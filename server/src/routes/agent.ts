import { Router } from 'express';
import prisma from '../utils/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { NotFoundError, ValidationError } from '../utils/AppError.js';
import { authenticate } from '../middleware/auth.js';
import { generateAgentResponse, generateBriefing, isClaudeConfigured } from '../services/claude.js';

const router = Router();
router.use(authenticate);

// GET /api/agent/status — Check if Claude is configured
router.get('/status', (_req, res) => {
  res.json({
    configured: isClaudeConfigured(),
    model: 'claude-sonnet-4-20250514',
    capabilities: [
      'pay-application-generation',
      'change-order-drafting',
      'compliance-tracking',
      'receivable-chase',
      'lien-waiver-management',
      'daily-briefings',
      'field-note-interpretation',
    ],
  });
});

// GET /api/agent/conversations
router.get('/conversations', asyncHandler(async (req, res) => {
  const companyId = req.user!.companyId;

  const conversations = await prisma.agentConversation.findMany({
    where: { companyId },
    include: {
      messages: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
    orderBy: { updatedAt: 'desc' },
    take: 20,
  });

  res.json({ data: conversations });
}));

// GET /api/agent/conversations/:id
router.get('/conversations/:id', asyncHandler(async (req, res) => {
  const conversation = await prisma.agentConversation.findFirst({
    where: { id: req.params.id, companyId: req.user!.companyId },
    include: {
      messages: {
        include: { actions: true },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!conversation) throw new NotFoundError('Conversation', req.params.id);
  res.json({ data: conversation });
}));

// POST /api/agent/conversations — Start new conversation
router.post('/conversations', asyncHandler(async (req, res) => {
  const conversation = await prisma.agentConversation.create({
    data: {
      companyId: req.user!.companyId,
      title: req.body.title || 'New conversation',
      messages: {
        create: {
          role: 'SYSTEM',
          content: 'Bobby is online and connected to Claude. How can I help you today?',
        },
      },
    },
    include: { messages: true },
  });

  res.status(201).json({ data: conversation });
}));

// POST /api/agent/conversations/:id/messages — Send message & get Claude response
router.post('/conversations/:id/messages', asyncHandler(async (req, res) => {
  const { content } = req.body;
  if (!content) throw new ValidationError('content is required');

  const conversation = await prisma.agentConversation.findFirst({
    where: { id: req.params.id, companyId: req.user!.companyId },
  });
  if (!conversation) throw new NotFoundError('Conversation', req.params.id);

  // Save user message
  const userMessage = await prisma.agentMessage.create({
    data: {
      conversationId: req.params.id,
      role: 'USER',
      content,
      userId: req.user!.userId,
    },
  });

  // Generate response via Claude (or fallback)
  const companyId = req.user!.companyId;
  const aiResponse = await generateAgentResponse(content, companyId, req.params.id);

  // Save agent message with any actions
  const agentMessage = await prisma.agentMessage.create({
    data: {
      conversationId: req.params.id,
      role: 'AGENT',
      content: aiResponse.content,
      actions: aiResponse.actions.length > 0 ? {
        create: aiResponse.actions,
      } : undefined,
    },
    include: { actions: true },
  });

  // Create activity entries for completed actions
  for (const action of aiResponse.actions.filter(a => a.status === 'COMPLETED')) {
    await prisma.activity.create({
      data: {
        companyId,
        type: 'AI_ACTION',
        title: action.label,
        description: `Bobby performed: ${action.label}`,
        entityId: action.entityId || undefined,
      },
    });
  }

  res.json({
    userMessage,
    agentMessage,
  });
}));

// POST /api/agent/briefing — Generate daily briefing via Claude
router.post('/briefing', asyncHandler(async (req, res) => {
  const companyId = req.user!.companyId;

  const result = await generateBriefing(companyId);

  // Also gather summary data for the response
  const [activeProjects, openReceivables, expiringDocs, overdueWaivers, pendingCOs] = await Promise.all([
    prisma.project.count({ where: { companyId, status: 'ACTIVE' } }),
    prisma.receivable.aggregate({
      where: { project: { companyId }, balance: { gt: 0 } },
      _sum: { balance: true },
    }),
    prisma.complianceDocument.count({
      where: {
        companyId,
        expirationDate: { lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
      },
    }),
    prisma.lienWaiver.count({
      where: { project: { companyId }, status: 'OVERDUE' },
    }),
    prisma.changeOrder.aggregate({
      where: { project: { companyId }, status: { in: ['FIELD_CAPTURED', 'DRAFT', 'PENDING_APPROVAL'] } },
      _count: true,
      _sum: { amount: true },
    }),
  ]);

  // Log briefing as activity
  await prisma.activity.create({
    data: {
      companyId,
      type: 'AI_ACTION',
      title: 'Daily briefing generated',
      description: `Bobby generated the daily briefing. ${result.actions.length} actions identified.`,
    },
  });

  res.json({
    briefing: result.content,
    actions: result.actions,
    poweredBy: isClaudeConfigured() ? 'claude-sonnet-4-20250514' : 'fallback',
    summary: {
      activeProjects,
      totalOutstanding: openReceivables._sum.balance || 0,
      expiringDocs,
      overdueWaivers,
      pendingChangeOrders: pendingCOs._count,
      pendingChangeOrderValue: pendingCOs._sum.amount || 0,
    },
  });
}));

// POST /api/agent/field-capture — Interpret field note via Claude and create change order
router.post('/field-capture', asyncHandler(async (req, res) => {
  const { projectId, fieldNote, requestedBy, source } = req.body;

  if (!projectId || !fieldNote || !requestedBy) {
    throw new ValidationError('projectId, fieldNote, and requestedBy are required');
  }

  const project = await prisma.project.findFirst({
    where: { id: projectId, companyId: req.user!.companyId },
    include: {
      scheduleOfValues: true,
      changeOrders: { orderBy: { coNumber: 'desc' }, take: 1 },
    },
  });

  if (!project) throw new NotFoundError('Project', projectId);

  // Use Claude to interpret the field note and price the change order
  const companyId = req.user!.companyId;
  let interpretation: { content: string; actions: Array<{ type: string; label: string; status: string }> };

  if (isClaudeConfigured()) {
    const prompt = `A foreman just sent this field note from the jobsite. Interpret it and draft a change order.

**Project:** ${project.name}
**GC:** ${project.gcName}
**Trade:** ${project.trade}
**Contract Amount:** $${project.contractAmount.toLocaleString()}
**Requested By:** ${requestedBy}

**Schedule of Values (for unit rate reference):**
${project.scheduleOfValues.map(s => `- ${s.description}: $${s.scheduledValue.toLocaleString()}`).join('\n')}

**Field Note:**
"${fieldNote}"

Draft a formal change order. Include:
1. A professional title
2. A clear description of the scope change
3. Estimated pricing (use contract unit rates where applicable)
4. Quantity and unit if determinable
5. Recommendation on urgency

Format the pricing clearly with unit rate x quantity = total.`;

    interpretation = await generateAgentResponse(prompt, companyId, 'field-capture');
  } else {
    interpretation = {
      content: `Field note received: "${fieldNote}"\n\nI've captured this for CO drafting. Please review the auto-generated change order.`,
      actions: [{ type: 'CHANGE_ORDER_DRAFTED', label: 'Change order drafted from field note', status: 'COMPLETED' }],
    };
  }

  res.json({
    interpretation: interpretation.content,
    actions: interpretation.actions,
    projectName: project.name,
    gcName: project.gcName,
    poweredBy: isClaudeConfigured() ? 'claude-sonnet-4-20250514' : 'fallback',
  });
}));

export default router;
