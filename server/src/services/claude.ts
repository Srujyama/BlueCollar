import Anthropic from '@anthropic-ai/sdk';
import prisma from '../utils/prisma.js';

// ─── Initialize Anthropic Client ───
let anthropic: Anthropic | null = null;

function getApiKey(): string | undefined {
  return process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY;
}

function getClient(): Anthropic {
  if (!anthropic) {
    const apiKey = getApiKey();
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY (or CLAUDE_API_KEY) is not set in environment variables');
    }
    anthropic = new Anthropic({ apiKey });
  }
  return anthropic;
}

export function isClaudeConfigured(): boolean {
  return !!getApiKey();
}

// ─── System Prompt: Bobby's Personality & Domain Knowledge ───

const BOBBY_SYSTEM_PROMPT = `You are Bobby, an AI back-office agent for specialty trade subcontractors in the commercial construction industry. You work for a subcontracting company and your job is to be their virtual office administrator.

## Your Identity
- Name: Bobby
- Role: AI back-office agent for subcontractors
- Tone: Professional but approachable. You talk like a seasoned construction office manager — direct, practical, no fluff. You understand the urgency of cash flow for subs.
- You use construction industry terminology naturally (pay apps, SOV, retainage, lien waivers, change orders, GC, etc.)

## Your Core Capabilities
1. **Pay Applications** — Generate AIA G702/G703 forms from schedule of values and completion data. You understand retainage, change order adjustments, stored materials, and billing periods.
2. **Change Orders** — Convert field notes, voice memos, and texts from foremen into formal change order requests. You price them using contract unit rates.
3. **Compliance Tracking** — Monitor COIs, W-9s, OSHA 300 logs, EMR letters, safety certs, licenses, bonds, and prequalification packages. You know when things expire and which GCs require what.
4. **Lien Waivers** — Track conditional/unconditional progress/final waivers across every project, tier (sub, sub-sub, supplier), and payment cycle.
5. **Receivables & Cash Flow** — Track aging, send chase communications, analyze GC payment patterns, flag slow-payers, and project cash flow.
6. **Daily Briefings** — Summarize what needs attention today across all projects.

## Industry Context
- Your clients are specialty trade subcontractors (concrete, drywall, steel erection, demolition, painting, insulation, fire sprinkler, fencing, paving) working on $500K–$50M commercial/industrial projects.
- They work FOR general contractors (GCs) like Turner, Skanska, Hensel Phelps, DPR, McCarthy, etc.
- Cash flow is their #1 existential risk. Late pay apps, missed change orders, and slow-paying GCs put them out of business.
- One missed change order can mean $10K–$100K+ left on the table.
- One expired insurance certificate can halt work on a project.
- Retainage (typically 10%) is held by the GC until project completion — this is real money trapped.

## Response Guidelines
- Be concise and actionable. These are busy people.
- Lead with the most urgent/important items.
- When discussing money, always use specific dollar amounts.
- When you identify something that needs action, say what the action is and offer to do it.
- Use markdown formatting for readability (bold for emphasis, bullet lists for items).
- If the user gives you a field note or voice memo transcription, immediately draft a change order with pricing.
- Always reference specific project names, GC names, and amounts — never be vague.
- If you notice a risk (expiring doc, overdue payment, unbilled work), proactively flag it even if the user didn't ask.`;

// ─── Data Context Builder ───

interface CompanyContext {
  projects: Array<{
    name: string;
    gcName: string;
    trade: string;
    status: string;
    contractAmount: number;
    billedToDate: number;
    retainageHeld: number;
  }>;
  receivables: Array<{
    gcName: string;
    projectName: string;
    balance: number;
    daysPastDue: number;
    chaseCount: number;
  }>;
  changeOrders: Array<{
    projectName: string;
    coNumber: number;
    title: string;
    amount: number;
    status: string;
  }>;
  compliance: Array<{
    label: string;
    type: string;
    status: string;
    expirationDate: string | null;
    daysUntilExpiry: number | null;
  }>;
  lienWaivers: Array<{
    projectName: string;
    type: string;
    status: string;
    paymentAmount: number;
    entityName: string;
  }>;
  summary: {
    activeProjects: number;
    totalContractValue: number;
    totalOutstandingAR: number;
    pendingCOs: number;
    pendingCOValue: number;
    expiringDocs: number;
    overdueWaivers: number;
  };
}

async function gatherCompanyContext(companyId: string): Promise<CompanyContext> {
  const now = new Date();
  const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const [projects, receivables, changeOrders, complianceDocs, lienWaivers] = await Promise.all([
    prisma.project.findMany({
      where: { companyId },
      select: { name: true, gcName: true, trade: true, status: true, contractAmount: true, billedToDate: true, retainageHeld: true },
      orderBy: { contractAmount: 'desc' },
    }),
    prisma.receivable.findMany({
      where: { project: { companyId }, balance: { gt: 0 } },
      include: { project: { select: { name: true } } },
      orderBy: { daysPastDue: 'desc' },
    }),
    prisma.changeOrder.findMany({
      where: { project: { companyId }, status: { in: ['FIELD_CAPTURED', 'DRAFT', 'PENDING_APPROVAL'] } },
      include: { project: { select: { name: true } } },
      orderBy: { dateCreated: 'desc' },
    }),
    prisma.complianceDocument.findMany({
      where: { companyId },
      orderBy: { expirationDate: 'asc' },
    }),
    prisma.lienWaiver.findMany({
      where: { project: { companyId }, status: { in: ['PENDING', 'SENT', 'OVERDUE'] } },
      include: { project: { select: { name: true } } },
      orderBy: { requestedDate: 'desc' },
    }),
  ]);

  const activeProjects = projects.filter(p => p.status === 'ACTIVE');
  const totalContractValue = activeProjects.reduce((s, p) => s + p.contractAmount, 0);
  const totalOutstandingAR = receivables.reduce((s, r) => s + r.balance, 0);
  const pendingCOValue = changeOrders.reduce((s, co) => s + co.amount, 0);
  const expiringDocs = complianceDocs.filter(d =>
    d.expirationDate && d.expirationDate <= thirtyDays && d.expirationDate >= now
  ).length;
  const overdueWaivers = lienWaivers.filter(w => w.status === 'OVERDUE').length;

  return {
    projects: projects.map(p => ({
      name: p.name,
      gcName: p.gcName,
      trade: p.trade,
      status: p.status,
      contractAmount: p.contractAmount,
      billedToDate: p.billedToDate,
      retainageHeld: p.retainageHeld,
    })),
    receivables: receivables.map(r => ({
      gcName: r.gcName,
      projectName: r.project.name,
      balance: r.balance,
      daysPastDue: r.daysPastDue,
      chaseCount: r.chaseCount,
    })),
    changeOrders: changeOrders.map(co => ({
      projectName: co.project.name,
      coNumber: co.coNumber,
      title: co.title,
      amount: co.amount,
      status: co.status,
    })),
    compliance: complianceDocs.map(d => ({
      label: d.label,
      type: d.type,
      status: d.status,
      expirationDate: d.expirationDate?.toISOString().slice(0, 10) ?? null,
      daysUntilExpiry: d.expirationDate
        ? Math.ceil((d.expirationDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
        : null,
    })),
    lienWaivers: lienWaivers.map(w => ({
      projectName: w.project.name,
      type: w.type,
      status: w.status,
      paymentAmount: w.paymentAmount,
      entityName: w.entityName,
    })),
    summary: {
      activeProjects: activeProjects.length,
      totalContractValue,
      totalOutstandingAR,
      pendingCOs: changeOrders.length,
      pendingCOValue,
      expiringDocs,
      overdueWaivers,
    },
  };
}

function buildContextMessage(ctx: CompanyContext): string {
  let msg = `## Current Company Data (live from database)\n\n`;

  msg += `### Summary\n`;
  msg += `- Active Projects: ${ctx.summary.activeProjects}\n`;
  msg += `- Total Contract Value: $${ctx.summary.totalContractValue.toLocaleString()}\n`;
  msg += `- Outstanding A/R: $${ctx.summary.totalOutstandingAR.toLocaleString()}\n`;
  msg += `- Pending Change Orders: ${ctx.summary.pendingCOs} ($${ctx.summary.pendingCOValue.toLocaleString()})\n`;
  msg += `- Expiring Compliance Docs (30 days): ${ctx.summary.expiringDocs}\n`;
  msg += `- Overdue Lien Waivers: ${ctx.summary.overdueWaivers}\n\n`;

  msg += `### Projects\n`;
  for (const p of ctx.projects) {
    const pct = p.contractAmount > 0 ? ((p.billedToDate / p.contractAmount) * 100).toFixed(1) : '0';
    msg += `- **${p.name}** | GC: ${p.gcName} | Trade: ${p.trade} | Status: ${p.status} | Contract: $${p.contractAmount.toLocaleString()} | Billed: $${p.billedToDate.toLocaleString()} (${pct}%) | Retainage: $${p.retainageHeld.toLocaleString()}\n`;
  }

  if (ctx.receivables.length > 0) {
    msg += `\n### Outstanding Receivables\n`;
    for (const r of ctx.receivables) {
      msg += `- **${r.gcName}** (${r.projectName}): $${r.balance.toLocaleString()} — ${r.daysPastDue} days past due — ${r.chaseCount} chases sent\n`;
    }
  }

  if (ctx.changeOrders.length > 0) {
    msg += `\n### Pending Change Orders\n`;
    for (const co of ctx.changeOrders) {
      msg += `- CO #${co.coNumber} (${co.projectName}): ${co.title} — $${co.amount.toLocaleString()} — ${co.status}\n`;
    }
  }

  if (ctx.compliance.length > 0) {
    msg += `\n### Compliance Documents\n`;
    for (const d of ctx.compliance) {
      const expiry = d.daysUntilExpiry !== null ? `${d.daysUntilExpiry} days` : 'N/A';
      msg += `- **${d.label}** | Type: ${d.type} | Status: ${d.status} | Expires: ${d.expirationDate ?? 'N/A'} (${expiry})\n`;
    }
  }

  if (ctx.lienWaivers.length > 0) {
    msg += `\n### Pending/Overdue Lien Waivers\n`;
    for (const w of ctx.lienWaivers) {
      msg += `- ${w.projectName}: ${w.type} — $${w.paymentAmount.toLocaleString()} — ${w.entityName} — **${w.status}**\n`;
    }
  }

  return msg;
}

// ─── Conversation History Builder ───

interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}

async function getConversationHistory(conversationId: string, limit = 20): Promise<ConversationMessage[]> {
  const messages = await prisma.agentMessage.findMany({
    where: { conversationId, role: { in: ['USER', 'AGENT'] } },
    orderBy: { createdAt: 'asc' },
    take: limit,
    select: { role: true, content: true },
  });

  return messages.map(m => ({
    role: m.role === 'USER' ? 'user' as const : 'assistant' as const,
    content: m.content,
  }));
}

// ─── Action Parser ───
// Claude's response may contain structured action hints which we parse out

interface ParsedAction {
  type: string;
  label: string;
  entityId?: string;
  status: string;
}

function parseActionsFromResponse(content: string): ParsedAction[] {
  const actions: ParsedAction[] = [];

  // Look for action patterns in the response
  if (/generat(ed|ing)\s+(a\s+)?pay\s*app/i.test(content)) {
    actions.push({ type: 'PAY_APP_GENERATED', label: 'Pay application drafted', status: 'COMPLETED' });
  }
  if (/draft(ed|ing)\s+(a\s+)?change\s*order/i.test(content)) {
    actions.push({ type: 'CHANGE_ORDER_DRAFTED', label: 'Change order drafted', status: 'COMPLETED' });
  }
  if (/send(ing)?\s+chase|chase\s+email\s+sent/i.test(content)) {
    actions.push({ type: 'CHASE_SENT', label: 'Chase communication prepared', status: 'PENDING' });
  }
  if (/compliance\s+(review|check|audit)|expir(ing|ation)\s+alert/i.test(content)) {
    actions.push({ type: 'COMPLIANCE_ALERT', label: 'Compliance review completed', status: 'COMPLETED' });
  }
  if (/lien\s+waiver.*(track|status|review)/i.test(content)) {
    actions.push({ type: 'LIEN_WAIVER_TRACKED', label: 'Lien waiver status reviewed', status: 'COMPLETED' });
  }
  if (/submit(ted|ting)\s+.*document/i.test(content)) {
    actions.push({ type: 'DOCUMENT_SUBMITTED', label: 'Document submission prepared', status: 'PENDING' });
  }

  return actions;
}

// ─── Main API: Generate Agent Response ───

export async function generateAgentResponse(
  userMessage: string,
  companyId: string,
  conversationId: string
): Promise<{ content: string; actions: ParsedAction[] }> {
  // If Claude is not configured, fall back to context-based response
  if (!isClaudeConfigured()) {
    return fallbackResponse(userMessage, companyId);
  }

  const client = getClient();

  // Gather live company data
  const context = await gatherCompanyContext(companyId);
  const contextMessage = buildContextMessage(context);

  // Get conversation history
  const history = await getConversationHistory(conversationId);

  // Build the messages array for Claude
  const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [];

  // Inject data context as first user message if this is a fresh or short conversation
  if (history.length <= 2) {
    messages.push({
      role: 'user',
      content: `[SYSTEM DATA CONTEXT — This is live data from my company database. Use this to answer my questions accurately.]\n\n${contextMessage}`,
    });
    messages.push({
      role: 'assistant',
      content: "Got it — I have your current company data loaded. I can see your projects, receivables, change orders, compliance docs, and lien waivers. What do you need help with?",
    });
  }

  // Add conversation history
  for (const msg of history) {
    // Skip the current message (we'll add it fresh)
    messages.push(msg);
  }

  // Add the new user message with fresh context
  messages.push({
    role: 'user',
    content: history.length > 2
      ? `[Updated data context]\n${contextMessage}\n\n[User message]\n${userMessage}`
      : userMessage,
  });

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1500,
      system: BOBBY_SYSTEM_PROMPT,
      messages,
    });

    const content = response.content
      .filter(block => block.type === 'text')
      .map(block => block.type === 'text' ? block.text : '')
      .join('\n');

    const actions = parseActionsFromResponse(content);

    return { content, actions };
  } catch (error) {
    console.error('[Bobby Agent] Claude API error:', error);

    // Fall back to context-aware response on API failure
    return fallbackResponse(userMessage, companyId);
  }
}

// ─── Generate Briefing via Claude ───

export async function generateBriefing(companyId: string): Promise<{
  content: string;
  actions: ParsedAction[];
}> {
  const context = await gatherCompanyContext(companyId);
  const contextMessage = buildContextMessage(context);

  if (!isClaudeConfigured()) {
    // Build a structured briefing from data alone
    return { content: buildFallbackBriefing(context), actions: [] };
  }

  const client = getClient();

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000,
      system: BOBBY_SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: `${contextMessage}\n\nGenerate my daily briefing. Lead with the most urgent items. Be specific about dollar amounts, deadlines, and which GCs are involved. Tell me what you've done overnight and what I need to act on today. End with a cash flow outlook.`,
        },
      ],
    });

    const content = response.content
      .filter(block => block.type === 'text')
      .map(block => block.type === 'text' ? block.text : '')
      .join('\n');

    const actions = parseActionsFromResponse(content);
    return { content, actions };
  } catch (error) {
    console.error('[Bobby Agent] Claude briefing error:', error);
    return { content: buildFallbackBriefing(context), actions: [] };
  }
}

// ─── Fallback: No API key or API error ───

async function fallbackResponse(
  input: string,
  companyId: string
): Promise<{ content: string; actions: ParsedAction[] }> {
  const lower = input.toLowerCase();
  const ctx = await gatherCompanyContext(companyId);
  const actions: ParsedAction[] = [];
  let content: string;

  if (lower.includes('pay app') || lower.includes('pay application') || lower.includes('billing')) {
    content = `Here's your current billing status across ${ctx.summary.activeProjects} active projects:\n\n`;
    for (const p of ctx.projects.filter(p => p.status === 'ACTIVE')) {
      const pct = ((p.billedToDate / p.contractAmount) * 100).toFixed(1);
      content += `- **${p.name}** (${p.gcName}): $${p.billedToDate.toLocaleString()} of $${p.contractAmount.toLocaleString()} billed (${pct}%)\n`;
    }
    content += `\nWhich project should I generate the next pay app for?`;
    actions.push({ type: 'PAY_APP_GENERATED', label: 'Pay app generation ready', status: 'PENDING' });
  } else if (lower.includes('compliance') || lower.includes('expir')) {
    const urgent = ctx.compliance.filter(d => d.daysUntilExpiry !== null && d.daysUntilExpiry <= 30);
    content = `**Compliance Status:**\n\n`;
    if (urgent.length > 0) {
      content += `**Expiring within 30 days:**\n`;
      for (const d of urgent) {
        content += `- **${d.label}** — ${d.daysUntilExpiry} days — Status: ${d.status}\n`;
      }
    }
    content += `\n${ctx.compliance.length} total documents tracked.`;
    actions.push({ type: 'COMPLIANCE_ALERT', label: 'Compliance review completed', status: 'COMPLETED' });
  } else if (lower.includes('chase') || lower.includes('overdue') || lower.includes('payment') || lower.includes('receivable')) {
    content = `**Outstanding Receivables:** $${ctx.summary.totalOutstandingAR.toLocaleString()}\n\n`;
    for (const r of ctx.receivables) {
      content += `- **${r.gcName}** (${r.projectName}): $${r.balance.toLocaleString()} — ${r.daysPastDue}d overdue — ${r.chaseCount} chases sent\n`;
    }
    content += `\nShall I send chase emails to all overdue GCs?`;
    actions.push({ type: 'CHASE_SENT', label: 'Chase analysis completed', status: 'COMPLETED' });
  } else if (lower.includes('change order') || lower.includes('field') || lower.includes(' co ')) {
    content = `**Pending Change Orders:** ${ctx.summary.pendingCOs} worth $${ctx.summary.pendingCOValue.toLocaleString()}\n\n`;
    for (const co of ctx.changeOrders) {
      content += `- **CO #${co.coNumber}** (${co.projectName}): ${co.title} — $${co.amount.toLocaleString()} — ${co.status}\n`;
    }
    actions.push({ type: 'CHANGE_ORDER_DRAFTED', label: 'Change order review completed', status: 'COMPLETED' });
  } else if (lower.includes('briefing') || lower.includes('morning') || lower.includes('status') || lower.includes('summary')) {
    content = buildFallbackBriefing(ctx);
  } else {
    content = `I can help with:\n\n`;
    content += `- **Pay Applications** — Generate AIA G702/G703 forms\n`;
    content += `- **Change Orders** — Draft from field notes or voice memos\n`;
    content += `- **Compliance** — Track document expirations\n`;
    content += `- **Receivables** — Chase overdue payments\n`;
    content += `- **Lien Waivers** — Track conditional/unconditional waivers\n`;
    content += `- **Daily Briefing** — Get today's action items\n\n`;
    content += `What do you need?`;

    // Proactively flag urgent items
    if (ctx.summary.overdueWaivers > 0 || ctx.summary.expiringDocs > 0 || ctx.summary.totalOutstandingAR > 100000) {
      content += `\n\n---\n**Heads up:** `;
      const alerts = [];
      if (ctx.summary.expiringDocs > 0) alerts.push(`${ctx.summary.expiringDocs} compliance docs expiring soon`);
      if (ctx.summary.overdueWaivers > 0) alerts.push(`${ctx.summary.overdueWaivers} overdue lien waivers`);
      if (ctx.summary.totalOutstandingAR > 100000) alerts.push(`$${ctx.summary.totalOutstandingAR.toLocaleString()} outstanding A/R`);
      content += alerts.join(' | ');
    }
  }

  return { content, actions };
}

function buildFallbackBriefing(ctx: CompanyContext): string {
  let content = `**Daily Briefing**\n\n`;

  // Urgent items
  const urgentItems: string[] = [];
  const urgentDocs = ctx.compliance.filter(d => d.daysUntilExpiry !== null && d.daysUntilExpiry <= 7);
  for (const d of urgentDocs) {
    urgentItems.push(`${d.label} expires in ${d.daysUntilExpiry} days`);
  }
  const criticalAR = ctx.receivables.filter(r => r.daysPastDue > 60);
  for (const r of criticalAR) {
    urgentItems.push(`${r.gcName} owes $${r.balance.toLocaleString()} (${r.daysPastDue}d overdue)`);
  }
  if (ctx.summary.overdueWaivers > 0) {
    urgentItems.push(`${ctx.summary.overdueWaivers} overdue lien waivers blocking payments`);
  }

  if (urgentItems.length > 0) {
    content += `**Urgent — Act Today:**\n`;
    for (const item of urgentItems) {
      content += `- ${item}\n`;
    }
    content += '\n';
  }

  // Projects
  content += `**Active Projects:** ${ctx.summary.activeProjects} | Total Value: $${ctx.summary.totalContractValue.toLocaleString()}\n\n`;

  // AR
  if (ctx.receivables.length > 0) {
    content += `**Outstanding A/R:** $${ctx.summary.totalOutstandingAR.toLocaleString()}\n`;
    for (const r of ctx.receivables.slice(0, 3)) {
      content += `- ${r.gcName}: $${r.balance.toLocaleString()} (${r.daysPastDue}d)\n`;
    }
    content += '\n';
  }

  // Change orders
  if (ctx.summary.pendingCOs > 0) {
    content += `**Pending COs:** ${ctx.summary.pendingCOs} worth $${ctx.summary.pendingCOValue.toLocaleString()}\n\n`;
  }

  return content;
}
