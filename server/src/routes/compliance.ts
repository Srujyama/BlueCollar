import { Router } from 'express';
import prisma from '../utils/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { NotFoundError, ValidationError } from '../utils/AppError.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/compliance
router.get('/', asyncHandler(async (req, res) => {
  const { status, type } = req.query;
  const companyId = req.user!.companyId;

  const where: Record<string, unknown> = { companyId };

  if (status && status !== 'all') {
    where.status = String(status).toUpperCase().replace(/-/g, '_');
  }
  if (type) {
    where.type = String(type).toUpperCase().replace(/-/g, '_');
  }

  const docs = await prisma.complianceDocument.findMany({
    where,
    include: { project: { select: { name: true } } },
    orderBy: [{ expirationDate: 'asc' }],
  });

  // Compute days until expiry
  const now = new Date();
  const enriched = docs.map((doc) => ({
    ...doc,
    daysUntilExpiry: doc.expirationDate
      ? Math.ceil((doc.expirationDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : null,
  }));

  res.json({ data: enriched, count: enriched.length });
}));

// GET /api/compliance/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const doc = await prisma.complianceDocument.findFirst({
    where: { id: req.params.id, companyId: req.user!.companyId },
    include: { project: { select: { name: true } } },
  });
  if (!doc) throw new NotFoundError('Compliance Document', req.params.id);
  res.json({ data: doc });
}));

// POST /api/compliance
router.post('/', asyncHandler(async (req, res) => {
  const { type, label, gcName, projectId, expirationDate, fileName, fileUrl, autoRenew, requiredBy } = req.body;

  if (!type || !label) {
    throw new ValidationError('type and label are required');
  }

  const doc = await prisma.complianceDocument.create({
    data: {
      companyId: req.user!.companyId,
      type: String(type).toUpperCase().replace(/-/g, '_'),
      label,
      gcName,
      projectId,
      expirationDate: expirationDate ? new Date(expirationDate) : undefined,
      fileName,
      fileUrl,
      autoRenew: autoRenew || false,
      requiredBy: requiredBy || [],
    },
  });

  res.status(201).json({ data: doc });
}));

// PATCH /api/compliance/:id
router.patch('/:id', asyncHandler(async (req, res) => {
  const existing = await prisma.complianceDocument.findFirst({
    where: { id: req.params.id, companyId: req.user!.companyId },
  });
  if (!existing) throw new NotFoundError('Compliance Document', req.params.id);

  const { label, status, expirationDate, fileName, fileUrl, autoRenew, requiredBy, lastSubmitted } = req.body;

  const doc = await prisma.complianceDocument.update({
    where: { id: req.params.id },
    data: {
      ...(label && { label }),
      ...(status && { status: String(status).toUpperCase().replace(/-/g, '_') }),
      ...(expirationDate && { expirationDate: new Date(expirationDate) }),
      ...(fileName && { fileName }),
      ...(fileUrl && { fileUrl }),
      ...(autoRenew !== undefined && { autoRenew }),
      ...(requiredBy && { requiredBy }),
      ...(lastSubmitted && { lastSubmitted: new Date(lastSubmitted) }),
      lastUpdated: new Date(),
    },
  });

  res.json({ data: doc });
}));

// POST /api/compliance/:id/submit — Submit to GC
router.post('/:id/submit', asyncHandler(async (req, res) => {
  const doc = await prisma.complianceDocument.findFirst({
    where: { id: req.params.id, companyId: req.user!.companyId },
  });
  if (!doc) throw new NotFoundError('Compliance Document', req.params.id);

  const updated = await prisma.complianceDocument.update({
    where: { id: req.params.id },
    data: {
      status: 'SUBMITTED',
      lastSubmitted: new Date(),
    },
  });

  await prisma.activity.create({
    data: {
      companyId: req.user!.companyId,
      type: 'COMPLIANCE',
      title: `${doc.label} submitted`,
      description: doc.gcName ? `Submitted to ${doc.gcName}` : 'Compliance document submitted',
      entityId: doc.id,
    },
  });

  res.json({ data: updated });
}));

// GET /api/compliance/expiring — Get all expiring documents
router.get('/expiring/summary', asyncHandler(async (req, res) => {
  const companyId = req.user!.companyId;
  const now = new Date();
  const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const expiring = await prisma.complianceDocument.findMany({
    where: {
      companyId,
      expirationDate: {
        lte: thirtyDays,
        gte: now,
      },
    },
    orderBy: { expirationDate: 'asc' },
  });

  const expired = await prisma.complianceDocument.findMany({
    where: {
      companyId,
      expirationDate: { lt: now },
      status: { not: 'EXPIRED' },
    },
  });

  // Auto-update expired docs
  if (expired.length > 0) {
    await prisma.complianceDocument.updateMany({
      where: {
        id: { in: expired.map((d) => d.id) },
      },
      data: { status: 'EXPIRED' },
    });
  }

  res.json({
    expiringSoon: expiring.length,
    expired: expired.length,
    data: [...expired, ...expiring],
  });
}));

// DELETE /api/compliance/:id
router.delete('/:id', asyncHandler(async (req, res) => {
  const existing = await prisma.complianceDocument.findFirst({
    where: { id: req.params.id, companyId: req.user!.companyId },
  });
  if (!existing) throw new NotFoundError('Compliance Document', req.params.id);

  await prisma.complianceDocument.delete({ where: { id: req.params.id } });
  res.json({ message: 'Compliance document deleted' });
}));

export default router;
