import { Router } from 'express';
import prisma from '../utils/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { NotFoundError, ValidationError } from '../utils/AppError.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/receivables
router.get('/', asyncHandler(async (req, res) => {
  const { risk, projectId, gcName, overdue } = req.query;
  const companyId = req.user!.companyId;

  const where: Record<string, unknown> = {
    project: { companyId },
  };

  if (risk && risk !== 'all') {
    where.paymentRisk = String(risk).toUpperCase();
  }
  if (projectId) where.projectId = String(projectId);
  if (gcName) where.gcName = { contains: String(gcName), mode: 'insensitive' };
  if (overdue === 'true') where.balance = { gt: 0 };

  const receivables = await prisma.receivable.findMany({
    where,
    include: { project: { select: { name: true, gcName: true } } },
    orderBy: { daysPastDue: 'desc' },
  });

  // Compute aging buckets
  const now = new Date();
  const enriched = receivables.map((r) => {
    const pastDue = r.balance > 0
      ? Math.max(0, Math.ceil((now.getTime() - r.dueDate.getTime()) / (1000 * 60 * 60 * 24)))
      : 0;
    let agingBucket: string;
    if (pastDue === 0 || r.balance === 0) agingBucket = 'current';
    else if (pastDue <= 30) agingBucket = '1-30';
    else if (pastDue <= 60) agingBucket = '31-60';
    else if (pastDue <= 90) agingBucket = '61-90';
    else agingBucket = '90+';

    return { ...r, daysPastDue: pastDue, agingBucket };
  });

  res.json({ data: enriched, count: enriched.length });
}));

// GET /api/receivables/aging — Aging summary
router.get('/aging/summary', asyncHandler(async (req, res) => {
  const companyId = req.user!.companyId;

  const receivables = await prisma.receivable.findMany({
    where: { project: { companyId }, balance: { gt: 0 } },
  });

  const now = new Date();
  const aging = { current: 0, '1-30': 0, '31-60': 0, '61-90': 0, '90+': 0 };
  let totalOutstanding = 0;

  for (const r of receivables) {
    const pastDue = Math.max(0, Math.ceil((now.getTime() - r.dueDate.getTime()) / (1000 * 60 * 60 * 24)));
    totalOutstanding += r.balance;

    if (pastDue === 0) aging.current += r.balance;
    else if (pastDue <= 30) aging['1-30'] += r.balance;
    else if (pastDue <= 60) aging['31-60'] += r.balance;
    else if (pastDue <= 90) aging['61-90'] += r.balance;
    else aging['90+'] += r.balance;
  }

  res.json({ totalOutstanding, aging });
}));

// GET /api/receivables/gc-profiles — GC payment profiles
router.get('/gc-profiles/summary', asyncHandler(async (req, res) => {
  const companyId = req.user!.companyId;

  const receivables = await prisma.receivable.findMany({
    where: { project: { companyId } },
    include: { project: { select: { gcName: true } } },
  });

  const profiles = new Map<string, {
    gcName: string;
    totalPaid: number;
    totalOutstanding: number;
    totalPayDays: number;
    paidCount: number;
    projectSet: Set<string>;
  }>();

  for (const r of receivables) {
    const gc = r.gcName;
    if (!profiles.has(gc)) {
      profiles.set(gc, { gcName: gc, totalPaid: 0, totalOutstanding: 0, totalPayDays: 0, paidCount: 0, projectSet: new Set() });
    }
    const p = profiles.get(gc)!;
    p.projectSet.add(r.projectId);

    if (r.balance === 0 && r.paidAmount > 0) {
      p.totalPaid += r.paidAmount;
      p.paidCount += 1;
      p.totalPayDays += r.daysPastDue;
    } else {
      p.totalOutstanding += r.balance;
    }
  }

  const result = Array.from(profiles.values()).map((p) => {
    const avgPayDays = p.paidCount > 0 ? Math.round(p.totalPayDays / p.paidCount) : 0;
    let riskScore: string;
    if (p.totalOutstanding > 200000 || avgPayDays > 60) riskScore = 'critical';
    else if (p.totalOutstanding > 50000 || avgPayDays > 45) riskScore = 'high';
    else if (avgPayDays > 30) riskScore = 'medium';
    else riskScore = 'low';

    return {
      gcName: p.gcName,
      avgPayDays,
      totalOutstanding: p.totalOutstanding,
      totalPaidLast12Mo: p.totalPaid,
      riskScore,
      projectCount: p.projectSet.size,
    };
  });

  res.json({ data: result });
}));

// GET /api/receivables/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const receivable = await prisma.receivable.findFirst({
    where: { id: req.params.id, project: { companyId: req.user!.companyId } },
    include: { project: { select: { name: true, gcName: true } } },
  });
  if (!receivable) throw new NotFoundError('Receivable', req.params.id);
  res.json({ data: receivable });
}));

// POST /api/receivables
router.post('/', asyncHandler(async (req, res) => {
  const { projectId, gcName, invoiceNumber, invoiceDate, dueDate, amount } = req.body;

  if (!projectId || !gcName || !invoiceNumber || !invoiceDate || !dueDate || !amount) {
    throw new ValidationError('projectId, gcName, invoiceNumber, invoiceDate, dueDate, and amount are required');
  }

  const project = await prisma.project.findFirst({
    where: { id: projectId, companyId: req.user!.companyId },
  });
  if (!project) throw new NotFoundError('Project', projectId);

  const receivable = await prisma.receivable.create({
    data: {
      projectId,
      gcName,
      invoiceNumber,
      invoiceDate: new Date(invoiceDate),
      dueDate: new Date(dueDate),
      amount,
      balance: amount,
    },
    include: { project: { select: { name: true, gcName: true } } },
  });

  res.status(201).json({ data: receivable });
}));

// POST /api/receivables/:id/chase — Send chase
router.post('/:id/chase', asyncHandler(async (req, res) => {
  const receivable = await prisma.receivable.findFirst({
    where: { id: req.params.id, project: { companyId: req.user!.companyId } },
    include: { project: { select: { name: true } } },
  });
  if (!receivable) throw new NotFoundError('Receivable', req.params.id);

  const updated = await prisma.receivable.update({
    where: { id: req.params.id },
    data: {
      chaseCount: receivable.chaseCount + 1,
      lastChaseDate: new Date(),
    },
  });

  await prisma.activity.create({
    data: {
      companyId: req.user!.companyId,
      type: 'RECEIVABLE',
      title: `Chase email sent to ${receivable.gcName}`,
      description: `$${receivable.balance.toLocaleString()} overdue on ${receivable.project.name}. Chase attempt #${receivable.chaseCount + 1}.`,
      projectId: receivable.projectId,
      entityId: receivable.id,
    },
  });

  res.json({
    data: updated,
    message: `Chase email #${receivable.chaseCount + 1} queued for ${receivable.gcName}`,
  });
}));

// POST /api/receivables/:id/payment — Record payment
router.post('/:id/payment', asyncHandler(async (req, res) => {
  const { amount } = req.body;
  if (!amount || amount <= 0) throw new ValidationError('A positive payment amount is required');

  const receivable = await prisma.receivable.findFirst({
    where: { id: req.params.id, project: { companyId: req.user!.companyId } },
    include: { project: { select: { name: true } } },
  });
  if (!receivable) throw new NotFoundError('Receivable', req.params.id);

  const newPaidAmount = receivable.paidAmount + amount;
  const newBalance = receivable.amount - newPaidAmount;
  const riskLevel = newBalance <= 0 ? 'LOW' : receivable.paymentRisk;

  const updated = await prisma.receivable.update({
    where: { id: req.params.id },
    data: {
      paidAmount: newPaidAmount,
      balance: Math.max(0, newBalance),
      paymentRisk: riskLevel,
      daysPastDue: newBalance <= 0 ? 0 : receivable.daysPastDue,
    },
  });

  await prisma.activity.create({
    data: {
      companyId: req.user!.companyId,
      type: 'RECEIVABLE',
      title: `Payment received from ${receivable.gcName}`,
      description: `$${amount.toLocaleString()} received on ${receivable.project.name}. ${newBalance > 0 ? `$${newBalance.toLocaleString()} remaining.` : 'Fully paid.'}`,
      projectId: receivable.projectId,
      entityId: receivable.id,
    },
  });

  res.json({ data: updated });
}));

// POST /api/receivables/chase-batch — Batch chase for all overdue
router.post('/chase-batch/send', asyncHandler(async (req, res) => {
  const companyId = req.user!.companyId;

  const overdue = await prisma.receivable.findMany({
    where: {
      project: { companyId },
      balance: { gt: 0 },
      dueDate: { lt: new Date() },
    },
    include: { project: { select: { name: true } } },
  });

  const results = [];
  for (const r of overdue) {
    await prisma.receivable.update({
      where: { id: r.id },
      data: {
        chaseCount: r.chaseCount + 1,
        lastChaseDate: new Date(),
      },
    });

    await prisma.activity.create({
      data: {
        companyId,
        type: 'RECEIVABLE',
        title: `Batch chase: ${r.gcName}`,
        description: `$${r.balance.toLocaleString()} overdue on ${r.project.name}`,
        projectId: r.projectId,
        entityId: r.id,
      },
    });

    results.push({
      id: r.id,
      gcName: r.gcName,
      projectName: r.project.name,
      balance: r.balance,
      chaseNumber: r.chaseCount + 1,
    });
  }

  res.json({
    message: `${results.length} chase emails queued`,
    data: results,
  });
}));

export default router;
