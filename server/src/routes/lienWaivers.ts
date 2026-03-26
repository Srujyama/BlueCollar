import { Router } from 'express';
import prisma from '../utils/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { NotFoundError, ValidationError } from '../utils/AppError.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/lien-waivers
router.get('/', asyncHandler(async (req, res) => {
  const { status, projectId, type, tier } = req.query;
  const companyId = req.user!.companyId;

  const where: Record<string, unknown> = {
    project: { companyId },
  };

  if (status && status !== 'all') {
    where.status = String(status).toUpperCase().replace(/-/g, '_');
  }
  if (projectId) where.projectId = String(projectId);
  if (type) where.type = String(type).toUpperCase().replace(/-/g, '_');
  if (tier) where.tier = String(tier).toUpperCase().replace(/-/g, '_');

  const waivers = await prisma.lienWaiver.findMany({
    where,
    include: {
      project: { select: { name: true, gcName: true } },
    },
    orderBy: { requestedDate: 'desc' },
  });

  res.json({ data: waivers, count: waivers.length });
}));

// GET /api/lien-waivers/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const waiver = await prisma.lienWaiver.findFirst({
    where: { id: req.params.id, project: { companyId: req.user!.companyId } },
    include: { project: { select: { name: true, gcName: true } } },
  });
  if (!waiver) throw new NotFoundError('Lien Waiver', req.params.id);
  res.json({ data: waiver });
}));

// POST /api/lien-waivers
router.post('/', asyncHandler(async (req, res) => {
  const { projectId, gcName, type, paymentAmount, throughDate, payAppNumber, tier, entityName } = req.body;

  if (!projectId || !gcName || !type || !paymentAmount || !throughDate || !payAppNumber || !entityName) {
    throw new ValidationError('projectId, gcName, type, paymentAmount, throughDate, payAppNumber, and entityName are required');
  }

  const project = await prisma.project.findFirst({
    where: { id: projectId, companyId: req.user!.companyId },
  });
  if (!project) throw new NotFoundError('Project', projectId);

  const waiver = await prisma.lienWaiver.create({
    data: {
      projectId,
      gcName,
      type: String(type).toUpperCase().replace(/-/g, '_'),
      paymentAmount,
      throughDate: new Date(throughDate),
      requestedDate: new Date(),
      payAppNumber,
      tier: tier ? String(tier).toUpperCase().replace(/-/g, '_') : 'SUB',
      entityName,
    },
    include: { project: { select: { name: true, gcName: true } } },
  });

  await prisma.activity.create({
    data: {
      companyId: req.user!.companyId,
      type: 'LIEN_WAIVER',
      title: `Lien waiver created for ${project.name}`,
      description: `${type} waiver — $${paymentAmount.toLocaleString()} — ${entityName}`,
      projectId,
      entityId: waiver.id,
    },
  });

  res.status(201).json({ data: waiver });
}));

// PATCH /api/lien-waivers/:id/status
router.patch('/:id/status', asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!status) throw new ValidationError('status is required');

  const waiver = await prisma.lienWaiver.findFirst({
    where: { id: req.params.id, project: { companyId: req.user!.companyId } },
  });
  if (!waiver) throw new NotFoundError('Lien Waiver', req.params.id);

  const normalizedStatus = String(status).toUpperCase().replace(/-/g, '_');
  const updateData: Record<string, unknown> = { status: normalizedStatus };
  if (normalizedStatus === 'RECEIVED' || normalizedStatus === 'EXECUTED') {
    updateData.receivedDate = new Date();
  }

  const updated = await prisma.lienWaiver.update({
    where: { id: req.params.id },
    data: updateData,
    include: { project: { select: { name: true, gcName: true } } },
  });

  res.json({ data: updated });
}));

// DELETE /api/lien-waivers/:id
router.delete('/:id', asyncHandler(async (req, res) => {
  const waiver = await prisma.lienWaiver.findFirst({
    where: { id: req.params.id, project: { companyId: req.user!.companyId } },
  });
  if (!waiver) throw new NotFoundError('Lien Waiver', req.params.id);

  await prisma.lienWaiver.delete({ where: { id: req.params.id } });
  res.json({ message: 'Lien waiver deleted' });
}));

export default router;
