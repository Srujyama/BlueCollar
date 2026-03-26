import { Router } from 'express';
import prisma from '../utils/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { NotFoundError, ValidationError } from '../utils/AppError.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/settings/company
router.get('/company', asyncHandler(async (req, res) => {
  const company = await prisma.company.findUnique({
    where: { id: req.user!.companyId },
  });
  if (!company) throw new NotFoundError('Company');
  res.json({ data: company });
}));

// PATCH /api/settings/company
router.patch('/company', asyncHandler(async (req, res) => {
  const { name, address, city, state, zip, phone, email, primaryTrade, employeeCount } = req.body;

  const company = await prisma.company.update({
    where: { id: req.user!.companyId },
    data: {
      ...(name && { name }),
      ...(address !== undefined && { address }),
      ...(city !== undefined && { city }),
      ...(state !== undefined && { state }),
      ...(zip !== undefined && { zip }),
      ...(phone !== undefined && { phone }),
      ...(email !== undefined && { email }),
      ...(primaryTrade !== undefined && { primaryTrade }),
      ...(employeeCount !== undefined && { employeeCount }),
    },
  });

  res.json({ data: company });
}));

// GET /api/settings/integrations
router.get('/integrations', asyncHandler(async (req, res) => {
  const integrations = await prisma.integration.findMany({
    where: { companyId: req.user!.companyId },
    orderBy: { name: 'asc' },
  });
  res.json({ data: integrations });
}));

// POST /api/settings/integrations
router.post('/integrations', asyncHandler(async (req, res) => {
  const { name, type, config } = req.body;

  if (!name || !type) {
    throw new ValidationError('name and type are required');
  }

  const integration = await prisma.integration.create({
    data: {
      companyId: req.user!.companyId,
      name,
      type: String(type).toUpperCase().replace(/-/g, '_'),
      config,
    },
  });

  res.status(201).json({ data: integration });
}));

// PATCH /api/settings/integrations/:id
router.patch('/integrations/:id', asyncHandler(async (req, res) => {
  const existing = await prisma.integration.findFirst({
    where: { id: req.params.id, companyId: req.user!.companyId },
  });
  if (!existing) throw new NotFoundError('Integration', req.params.id);

  const { connected, config, lastSyncAt } = req.body;

  const integration = await prisma.integration.update({
    where: { id: req.params.id },
    data: {
      ...(connected !== undefined && { connected }),
      ...(config !== undefined && { config }),
      ...(lastSyncAt && { lastSyncAt: new Date(lastSyncAt) }),
    },
  });

  res.json({ data: integration });
}));

// DELETE /api/settings/integrations/:id
router.delete('/integrations/:id', asyncHandler(async (req, res) => {
  const existing = await prisma.integration.findFirst({
    where: { id: req.params.id, companyId: req.user!.companyId },
  });
  if (!existing) throw new NotFoundError('Integration', req.params.id);

  await prisma.integration.delete({ where: { id: req.params.id } });
  res.json({ message: 'Integration removed' });
}));

// GET /api/settings/team
router.get('/team', asyncHandler(async (req, res) => {
  const users = await prisma.user.findMany({
    where: { companyId: req.user!.companyId },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'asc' },
  });
  res.json({ data: users });
}));

// POST /api/settings/team/invite
router.post('/team/invite', asyncHandler(async (req, res) => {
  const { email, firstName, lastName, role } = req.body;

  if (!email || !firstName || !lastName) {
    throw new ValidationError('email, firstName, and lastName are required');
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    throw new ValidationError('A user with this email already exists');
  }

  // In production, send invite email. For now, create with a temp password.
  const bcrypt = await import('bcryptjs');
  const tempPassword = await bcrypt.hash('changeme123', 12);

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: tempPassword,
      firstName,
      lastName,
      role: role || 'MEMBER',
      companyId: req.user!.companyId,
    },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
    },
  });

  res.status(201).json({ data: user, message: 'Team member invited' });
}));

export default router;
