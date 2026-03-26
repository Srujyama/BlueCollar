import { Router } from 'express';
import prisma from '../utils/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { NotFoundError, ValidationError } from '../utils/AppError.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/change-orders
router.get('/', asyncHandler(async (req, res) => {
  const { status, projectId, source } = req.query;
  const companyId = req.user!.companyId;

  const where: Record<string, unknown> = {
    project: { companyId },
  };

  if (status && status !== 'all') {
    where.status = String(status).toUpperCase().replace(/-/g, '_');
  }
  if (projectId) {
    where.projectId = String(projectId);
  }
  if (source) {
    where.source = String(source).toUpperCase().replace(/-/g, '_');
  }

  const changeOrders = await prisma.changeOrder.findMany({
    where,
    include: {
      project: { select: { name: true, gcName: true } },
    },
    orderBy: { dateCreated: 'desc' },
  });

  res.json({ data: changeOrders, count: changeOrders.length });
}));

// GET /api/change-orders/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const co = await prisma.changeOrder.findFirst({
    where: { id: req.params.id, project: { companyId: req.user!.companyId } },
    include: { project: { select: { name: true, gcName: true, gcContact: true } } },
  });

  if (!co) throw new NotFoundError('Change Order', req.params.id);
  res.json({ data: co });
}));

// POST /api/change-orders
router.post('/', asyncHandler(async (req, res) => {
  const { projectId, title, description, source, fieldNote, requestedBy, amount, unitRate, quantity, unit } = req.body;

  if (!projectId || !title || !requestedBy || amount === undefined) {
    throw new ValidationError('projectId, title, requestedBy, and amount are required');
  }

  const project = await prisma.project.findFirst({
    where: { id: projectId, companyId: req.user!.companyId },
    include: { changeOrders: { orderBy: { coNumber: 'desc' }, take: 1 } },
  });

  if (!project) throw new NotFoundError('Project', projectId);

  const nextCoNumber = (project.changeOrders[0]?.coNumber ?? 0) + 1;

  const co = await prisma.changeOrder.create({
    data: {
      projectId,
      coNumber: nextCoNumber,
      title,
      description: description || title,
      source: source ? String(source).toUpperCase().replace(/-/g, '_') : 'MANUAL',
      fieldNote,
      requestedBy,
      amount,
      unitRate,
      quantity,
      unit,
      aiDrafted: req.body.aiDrafted || false,
      aiPricedAmount: req.body.aiPricedAmount,
    },
    include: { project: { select: { name: true, gcName: true } } },
  });

  await prisma.activity.create({
    data: {
      companyId: req.user!.companyId,
      type: 'CHANGE_ORDER',
      title: `CO #${nextCoNumber} created: ${title}`,
      description: `${project.name} — $${amount.toLocaleString()} ${source === 'VOICE_MEMO' ? '(from voice memo)' : ''}`,
      projectId,
      entityId: co.id,
    },
  });

  res.status(201).json({ data: co });
}));

// POST /api/change-orders/field-capture — Voice memo / text to CO
router.post('/field-capture', asyncHandler(async (req, res) => {
  const { projectId, fieldNote, source, requestedBy } = req.body;

  if (!projectId || !fieldNote || !requestedBy) {
    throw new ValidationError('projectId, fieldNote, and requestedBy are required');
  }

  const project = await prisma.project.findFirst({
    where: { id: projectId, companyId: req.user!.companyId },
    include: {
      changeOrders: { orderBy: { coNumber: 'desc' }, take: 1 },
      scheduleOfValues: true,
    },
  });

  if (!project) throw new NotFoundError('Project', projectId);

  // AI simulation: parse field note and price it
  const aiAnalysis = simulateAIFieldCapture(fieldNote, project.scheduleOfValues);
  const nextCoNumber = (project.changeOrders[0]?.coNumber ?? 0) + 1;

  const co = await prisma.changeOrder.create({
    data: {
      projectId,
      coNumber: nextCoNumber,
      title: aiAnalysis.title,
      description: aiAnalysis.description,
      source: source ? String(source).toUpperCase().replace(/-/g, '_') : 'VOICE_MEMO',
      fieldNote,
      requestedBy,
      amount: aiAnalysis.amount,
      unitRate: aiAnalysis.unitRate,
      quantity: aiAnalysis.quantity,
      unit: aiAnalysis.unit,
      status: 'FIELD_CAPTURED',
      aiDrafted: true,
      aiPricedAmount: aiAnalysis.amount,
    },
    include: { project: { select: { name: true, gcName: true } } },
  });

  await prisma.activity.create({
    data: {
      companyId: req.user!.companyId,
      type: 'AI_ACTION',
      title: `AI captured field change: CO #${nextCoNumber}`,
      description: `"${fieldNote.substring(0, 100)}..." → $${aiAnalysis.amount.toLocaleString()}`,
      projectId,
      entityId: co.id,
    },
  });

  res.status(201).json({
    data: co,
    aiAnalysis: {
      confidence: aiAnalysis.confidence,
      pricingBasis: aiAnalysis.pricingBasis,
    },
  });
}));

// PATCH /api/change-orders/:id/status
router.patch('/:id/status', asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!status) throw new ValidationError('status is required');

  const co = await prisma.changeOrder.findFirst({
    where: { id: req.params.id, project: { companyId: req.user!.companyId } },
  });
  if (!co) throw new NotFoundError('Change Order', req.params.id);

  const normalizedStatus = String(status).toUpperCase().replace(/-/g, '_');
  const updateData: Record<string, unknown> = { status: normalizedStatus };
  if (normalizedStatus === 'APPROVED') updateData.dateApproved = new Date();

  const updated = await prisma.changeOrder.update({
    where: { id: req.params.id },
    data: updateData,
    include: { project: { select: { name: true, gcName: true } } },
  });

  res.json({ data: updated });
}));

// PATCH /api/change-orders/:id
router.patch('/:id', asyncHandler(async (req, res) => {
  const co = await prisma.changeOrder.findFirst({
    where: { id: req.params.id, project: { companyId: req.user!.companyId } },
  });
  if (!co) throw new NotFoundError('Change Order', req.params.id);

  const { title, description, amount, unitRate, quantity, unit, requestedBy } = req.body;

  const updated = await prisma.changeOrder.update({
    where: { id: req.params.id },
    data: {
      ...(title && { title }),
      ...(description && { description }),
      ...(amount !== undefined && { amount }),
      ...(unitRate !== undefined && { unitRate }),
      ...(quantity !== undefined && { quantity }),
      ...(unit !== undefined && { unit }),
      ...(requestedBy && { requestedBy }),
    },
    include: { project: { select: { name: true, gcName: true } } },
  });

  res.json({ data: updated });
}));

// Simple AI simulation for field capture parsing
function simulateAIFieldCapture(fieldNote: string, _sovLines: unknown[]) {
  const lower = fieldNote.toLowerCase();
  let title = 'Field-captured change';
  let description = fieldNote;
  let amount = 5000;
  let unitRate: number | undefined;
  let quantity: number | undefined;
  let unit: string | undefined;

  // Parse quantities from the note
  const qtyMatch = lower.match(/(\d+)\s*(linear\s*feet|lf|sf|square\s*feet|cy|cubic\s*yards|each|ea)/);
  if (qtyMatch) {
    quantity = parseInt(qtyMatch[1]);
    unit = qtyMatch[2].replace(/\s+/g, ' ').toUpperCase();
    if (unit === 'LINEAR FEET') unit = 'LF';
    if (unit === 'SQUARE FEET') unit = 'SF';
    if (unit === 'CUBIC YARDS') unit = 'CY';
    if (unit === 'EACH') unit = 'EA';
  }

  // Estimate pricing based on keywords
  if (lower.includes('framing') || lower.includes('frame')) {
    title = `Additional framing — ${quantity || ''} ${unit || 'LF'}`.trim();
    unitRate = 79;
    amount = (quantity || 100) * unitRate;
  } else if (lower.includes('concrete') || lower.includes('slab') || lower.includes('pour')) {
    title = `Additional concrete work — ${quantity || ''} ${unit || 'CY'}`.trim();
    unitRate = unit === 'SF' ? 12 : unit === 'CY' ? 450 : 237.5;
    amount = (quantity || 20) * unitRate;
  } else if (lower.includes('demo') || lower.includes('demolition')) {
    title = `Additional demolition — ${quantity || ''} ${unit || 'SF'}`.trim();
    unitRate = 8;
    amount = (quantity || 500) * unitRate;
  } else if (lower.includes('wall') || lower.includes('shear')) {
    title = `Shear wall modification — ${quantity || ''} ${unit || 'SF'}`.trim();
    unitRate = 237.5;
    amount = (quantity || 200) * unitRate;
  } else if (lower.includes('cure') || lower.includes('cold') || lower.includes('weather')) {
    title = 'Cold weather / cure protocol';
    amount = 12800;
  } else if (lower.includes('trench') || lower.includes('drain')) {
    title = `Trench drain — ${quantity || ''} ${unit || 'LF'}`.trim();
    unitRate = 230;
    amount = (quantity || 80) * unitRate;
  }

  if (quantity && unitRate) {
    amount = quantity * unitRate;
  }

  return {
    title,
    description,
    amount,
    unitRate,
    quantity,
    unit,
    confidence: 88 + Math.random() * 10,
    pricingBasis: unitRate ? `Contract unit rate: $${unitRate}/${unit}` : 'Historical project data',
  };
}

export default router;
