import { Router } from 'express';
import prisma from '../utils/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/activities
router.get('/', asyncHandler(async (req, res) => {
  const { type, urgent, projectId, limit } = req.query;
  const companyId = req.user!.companyId;

  const where: Record<string, unknown> = { companyId };

  if (type && type !== 'all') {
    where.type = String(type).toUpperCase().replace(/-/g, '_');
  }
  if (urgent === 'true') {
    where.urgent = true;
  }
  if (projectId) {
    where.projectId = String(projectId);
  }

  const activities = await prisma.activity.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: limit ? parseInt(String(limit)) : 50,
  });

  res.json({ data: activities, count: activities.length });
}));

export default router;
