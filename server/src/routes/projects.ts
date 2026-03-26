import { Router } from 'express';
import prisma from '../utils/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { NotFoundError, ValidationError } from '../utils/AppError.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/projects
router.get('/', asyncHandler(async (req, res) => {
  const { status, trade, search } = req.query;
  const companyId = req.user!.companyId;

  const where: Record<string, unknown> = { companyId };

  if (status && status !== 'all') {
    where.status = (status as string).toUpperCase().replace('-', '_');
  }
  if (trade) {
    where.trade = trade;
  }
  if (search) {
    where.OR = [
      { name: { contains: search as string, mode: 'insensitive' } },
      { gcName: { contains: search as string, mode: 'insensitive' } },
    ];
  }

  const projects = await prisma.project.findMany({
    where,
    include: {
      scheduleOfValues: { orderBy: { itemNumber: 'asc' } },
      _count: {
        select: {
          changeOrders: true,
          payApplications: true,
          lienWaivers: true,
        },
      },
    },
    orderBy: { updatedAt: 'desc' },
  });

  res.json({ data: projects, count: projects.length });
}));

// GET /api/projects/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const project = await prisma.project.findFirst({
    where: { id: req.params.id, companyId: req.user!.companyId },
    include: {
      scheduleOfValues: { orderBy: { itemNumber: 'asc' } },
      payApplications: { orderBy: { applicationNumber: 'desc' }, take: 5 },
      changeOrders: { orderBy: { coNumber: 'desc' } },
      lienWaivers: { orderBy: { requestedDate: 'desc' } },
      receivables: { orderBy: { invoiceDate: 'desc' } },
    },
  });

  if (!project) {
    throw new NotFoundError('Project', req.params.id);
  }

  res.json({ data: project });
}));

// POST /api/projects
router.post('/', asyncHandler(async (req, res) => {
  const { name, gcName, gcContact, trade, contractAmount, retainagePercent, startDate, expectedEnd, address, projectNumber, scheduleOfValues } = req.body;

  if (!name || !gcName || !trade || !contractAmount || !startDate || !expectedEnd || !projectNumber) {
    throw new ValidationError('name, gcName, trade, contractAmount, startDate, expectedEnd, and projectNumber are required');
  }

  const project = await prisma.project.create({
    data: {
      companyId: req.user!.companyId,
      name,
      gcName,
      gcContact,
      trade,
      contractAmount,
      retainagePercent: retainagePercent || 10,
      startDate: new Date(startDate),
      expectedEnd: new Date(expectedEnd),
      address,
      projectNumber,
      scheduleOfValues: scheduleOfValues ? {
        create: scheduleOfValues.map((line: { itemNumber: string; description: string; scheduledValue: number }) => ({
          itemNumber: line.itemNumber,
          description: line.description,
          scheduledValue: line.scheduledValue,
        })),
      } : undefined,
    },
    include: { scheduleOfValues: true },
  });

  // Create activity
  await prisma.activity.create({
    data: {
      companyId: req.user!.companyId,
      type: 'PAY_APP',
      title: `New project created: ${name}`,
      description: `Project ${projectNumber} with ${gcName} for ${contractAmount.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}`,
      projectId: project.id,
    },
  });

  res.status(201).json({ data: project });
}));

// PATCH /api/projects/:id
router.patch('/:id', asyncHandler(async (req, res) => {
  const existing = await prisma.project.findFirst({
    where: { id: req.params.id, companyId: req.user!.companyId },
  });

  if (!existing) {
    throw new NotFoundError('Project', req.params.id);
  }

  const { name, gcName, gcContact, trade, status, contractAmount, billedToDate, retainageHeld, retainagePercent, startDate, expectedEnd, address, projectNumber } = req.body;

  const project = await prisma.project.update({
    where: { id: req.params.id },
    data: {
      ...(name && { name }),
      ...(gcName && { gcName }),
      ...(gcContact !== undefined && { gcContact }),
      ...(trade && { trade }),
      ...(status && { status: status.toUpperCase().replace('-', '_') }),
      ...(contractAmount !== undefined && { contractAmount }),
      ...(billedToDate !== undefined && { billedToDate }),
      ...(retainageHeld !== undefined && { retainageHeld }),
      ...(retainagePercent !== undefined && { retainagePercent }),
      ...(startDate && { startDate: new Date(startDate) }),
      ...(expectedEnd && { expectedEnd: new Date(expectedEnd) }),
      ...(address !== undefined && { address }),
      ...(projectNumber && { projectNumber }),
    },
    include: { scheduleOfValues: true },
  });

  res.json({ data: project });
}));

// DELETE /api/projects/:id
router.delete('/:id', asyncHandler(async (req, res) => {
  const existing = await prisma.project.findFirst({
    where: { id: req.params.id, companyId: req.user!.companyId },
  });

  if (!existing) {
    throw new NotFoundError('Project', req.params.id);
  }

  await prisma.project.delete({ where: { id: req.params.id } });
  res.json({ message: 'Project deleted' });
}));

// ─── Schedule of Values sub-routes ───

// POST /api/projects/:id/sov
router.post('/:id/sov', asyncHandler(async (req, res) => {
  const project = await prisma.project.findFirst({
    where: { id: req.params.id, companyId: req.user!.companyId },
  });
  if (!project) {
    throw new NotFoundError('Project', req.params.id);
  }

  const { itemNumber, description, scheduledValue } = req.body;
  if (!itemNumber || !description || scheduledValue === undefined) {
    throw new ValidationError('itemNumber, description, and scheduledValue are required');
  }

  const line = await prisma.scheduleOfValueLine.create({
    data: {
      projectId: req.params.id,
      itemNumber,
      description,
      scheduledValue,
    },
  });

  res.status(201).json({ data: line });
}));

// PATCH /api/projects/:id/sov/:lineId
router.patch('/:id/sov/:lineId', asyncHandler(async (req, res) => {
  const line = await prisma.scheduleOfValueLine.findFirst({
    where: { id: req.params.lineId, projectId: req.params.id },
  });
  if (!line) {
    throw new NotFoundError('Schedule of Value Line', req.params.lineId);
  }

  const updated = await prisma.scheduleOfValueLine.update({
    where: { id: req.params.lineId },
    data: req.body,
  });

  res.json({ data: updated });
}));

export default router;
