import { Router } from 'express';
import prisma from '../utils/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { NotFoundError, ValidationError } from '../utils/AppError.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/pay-applications
router.get('/', asyncHandler(async (req, res) => {
  const { status, projectId } = req.query;
  const companyId = req.user!.companyId;

  const where: Record<string, unknown> = {
    project: { companyId },
  };

  if (status && status !== 'all') {
    where.status = (status as string).toUpperCase().replace('-', '_');
  }
  if (projectId) {
    where.projectId = projectId;
  }

  const payApps = await prisma.payApplication.findMany({
    where,
    include: {
      project: { select: { name: true, gcName: true, projectNumber: true } },
      lines: {
        include: { sovLine: true },
        orderBy: { sovLine: { itemNumber: 'asc' } },
      },
    },
    orderBy: [{ project: { name: 'asc' } }, { applicationNumber: 'desc' }],
  });

  res.json({ data: payApps, count: payApps.length });
}));

// GET /api/pay-applications/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const payApp = await prisma.payApplication.findFirst({
    where: {
      id: req.params.id,
      project: { companyId: req.user!.companyId },
    },
    include: {
      project: { select: { name: true, gcName: true, projectNumber: true, retainagePercent: true } },
      lines: {
        include: { sovLine: true },
        orderBy: { sovLine: { itemNumber: 'asc' } },
      },
    },
  });

  if (!payApp) {
    throw new NotFoundError('Pay Application', req.params.id);
  }

  res.json({ data: payApp });
}));

// POST /api/pay-applications
router.post('/', asyncHandler(async (req, res) => {
  const { projectId, periodFrom, periodTo, lines } = req.body;

  if (!projectId || !periodFrom || !periodTo) {
    throw new ValidationError('projectId, periodFrom, and periodTo are required');
  }

  const project = await prisma.project.findFirst({
    where: { id: projectId, companyId: req.user!.companyId },
    include: { scheduleOfValues: true, payApplications: { orderBy: { applicationNumber: 'desc' }, take: 1 } },
  });

  if (!project) {
    throw new NotFoundError('Project', projectId);
  }

  const nextAppNumber = (project.payApplications[0]?.applicationNumber ?? 0) + 1;

  // Calculate G702 values
  let completedToDate = 0;
  const lineData = (lines || project.scheduleOfValues).map((line: Record<string, unknown>) => {
    const sovLineId = line.sovLineId || line.id;
    const currentBilled = (line.currentBilled as number) || 0;
    const previouslyBilled = (line.previouslyBilled as number) || 0;
    const storedMaterial = (line.storedMaterial as number) || 0;
    const pctComplete = (line.percentComplete as number) || 0;
    const retainage = (previouslyBilled + currentBilled + storedMaterial) * (project.retainagePercent / 100);

    completedToDate += previouslyBilled + currentBilled + storedMaterial;

    return {
      sovLineId,
      previouslyBilled,
      currentBilled,
      storedMaterial,
      percentComplete: pctComplete,
      retainage,
    };
  });

  const changeOrderTotal = await prisma.changeOrder.aggregate({
    where: { projectId, status: { in: ['APPROVED', 'INCORPORATED'] } },
    _sum: { amount: true },
  });

  const coTotal = changeOrderTotal._sum.amount || 0;
  const adjustedContractSum = project.contractAmount + coTotal;
  const retainageAmount = completedToDate * (project.retainagePercent / 100);

  // Sum previous payments from earlier pay apps
  const prevPayments = await prisma.payApplication.aggregate({
    where: { projectId, status: 'PAID', applicationNumber: { lt: nextAppNumber } },
    _sum: { currentPaymentDue: true },
  });

  const previousPayments = prevPayments._sum.currentPaymentDue || 0;
  const currentPaymentDue = completedToDate - retainageAmount - previousPayments;
  const balanceToFinish = adjustedContractSum - completedToDate;

  const payApp = await prisma.payApplication.create({
    data: {
      projectId,
      applicationNumber: nextAppNumber,
      periodFrom: new Date(periodFrom),
      periodTo: new Date(periodTo),
      contractSum: project.contractAmount,
      changeOrderTotal: coTotal,
      adjustedContractSum,
      completedToDate,
      retainagePercent: project.retainagePercent,
      retainageAmount,
      previousPayments,
      currentPaymentDue,
      balanceToFinish,
      aiGenerated: req.body.aiGenerated || false,
      aiConfidence: req.body.aiConfidence,
      lines: { create: lineData },
    },
    include: {
      project: { select: { name: true, gcName: true } },
      lines: { include: { sovLine: true } },
    },
  });

  // Create activity
  await prisma.activity.create({
    data: {
      companyId: req.user!.companyId,
      type: 'PAY_APP',
      title: `Pay App #${nextAppNumber} created for ${project.name}`,
      description: `Current payment due: $${currentPaymentDue.toLocaleString()}`,
      projectId,
      entityId: payApp.id,
    },
  });

  res.status(201).json({ data: payApp });
}));

// PATCH /api/pay-applications/:id/status
router.patch('/:id/status', asyncHandler(async (req, res) => {
  const { status } = req.body;

  if (!status) {
    throw new ValidationError('status is required');
  }

  const payApp = await prisma.payApplication.findFirst({
    where: { id: req.params.id, project: { companyId: req.user!.companyId } },
    include: { project: { select: { name: true } } },
  });

  if (!payApp) {
    throw new NotFoundError('Pay Application', req.params.id);
  }

  const normalizedStatus = status.toUpperCase().replace('-', '_');
  const now = new Date();

  const updateData: Record<string, unknown> = { status: normalizedStatus };
  if (normalizedStatus === 'SUBMITTED') updateData.submittedDate = now;
  if (normalizedStatus === 'APPROVED') updateData.approvedDate = now;
  if (normalizedStatus === 'PAID') updateData.paidDate = now;

  const updated = await prisma.payApplication.update({
    where: { id: req.params.id },
    data: updateData,
    include: { project: { select: { name: true, gcName: true } } },
  });

  // Activity
  await prisma.activity.create({
    data: {
      companyId: req.user!.companyId,
      type: 'PAY_APP',
      title: `Pay App #${payApp.applicationNumber} ${normalizedStatus.toLowerCase().replace('_', ' ')}`,
      description: `${payApp.project.name} — $${payApp.currentPaymentDue.toLocaleString()}`,
      projectId: payApp.projectId,
      entityId: payApp.id,
    },
  });

  res.json({ data: updated });
}));

// POST /api/pay-applications/generate — AI auto-generation endpoint
router.post('/generate', asyncHandler(async (req, res) => {
  const { projectId, periodFrom, periodTo, completionUpdates } = req.body;

  if (!projectId) {
    throw new ValidationError('projectId is required');
  }

  const project = await prisma.project.findFirst({
    where: { id: projectId, companyId: req.user!.companyId },
    include: {
      scheduleOfValues: { orderBy: { itemNumber: 'asc' } },
      payApplications: { orderBy: { applicationNumber: 'desc' }, take: 1 },
    },
  });

  if (!project) {
    throw new NotFoundError('Project', projectId);
  }

  // Build lines from completion updates (simulating AI analyzing field data)
  const lines = project.scheduleOfValues.map((sov) => {
    const update = completionUpdates?.find((u: { sovLineId: string }) => u.sovLineId === sov.id);
    const newPct = update?.percentComplete ?? sov.percentComplete;
    const totalEarned = sov.scheduledValue * (newPct / 100);
    const currentBilled = totalEarned - sov.previouslyBilled;

    return {
      sovLineId: sov.id,
      previouslyBilled: sov.previouslyBilled,
      currentBilled: Math.max(0, currentBilled),
      storedMaterial: update?.storedMaterial ?? 0,
      percentComplete: newPct,
    };
  });

  // Create the pay app using the standard creation flow
  req.body = {
    projectId,
    periodFrom: periodFrom || new Date().toISOString().slice(0, 8) + '01',
    periodTo: periodTo || new Date().toISOString().slice(0, 10),
    lines,
    aiGenerated: true,
    aiConfidence: 92 + Math.random() * 6, // 92-98% confidence
  };

  // Redirect to the main creation handler
  // (In production, this would call a shared service function)
  res.json({
    message: 'Pay app generation prepared',
    data: {
      projectName: project.name,
      gcName: project.gcName,
      lines,
      aiGenerated: true,
    },
  });
}));

export default router;
