import { Router } from 'express';
import prisma from '../utils/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/dashboard/kpis
router.get('/kpis', asyncHandler(async (req, res) => {
  const companyId = req.user!.companyId;

  // Active projects
  const activeProjects = await prisma.project.findMany({
    where: { companyId, status: 'ACTIVE' },
  });

  const totalActiveProjects = activeProjects.length;
  const totalContractValue = activeProjects.reduce((s, p) => s + p.contractAmount, 0);
  const totalBilledToDate = activeProjects.reduce((s, p) => s + p.billedToDate, 0);
  const totalRetainageHeld = activeProjects.reduce((s, p) => s + p.retainageHeld, 0);

  // Outstanding A/R
  const openReceivables = await prisma.receivable.findMany({
    where: { project: { companyId }, balance: { gt: 0 } },
  });
  const totalOutstandingAR = openReceivables.reduce((s, r) => s + r.balance, 0);
  const avgDaysToPayment = openReceivables.length > 0
    ? Math.round(openReceivables.reduce((s, r) => s + r.daysPastDue, 0) / openReceivables.length)
    : 0;

  // Pending change orders
  const pendingCOs = await prisma.changeOrder.findMany({
    where: {
      project: { companyId },
      status: { in: ['FIELD_CAPTURED', 'DRAFT', 'PENDING_APPROVAL'] },
    },
  });
  const pendingChangeOrders = pendingCOs.length;
  const pendingChangeOrderValue = pendingCOs.reduce((s, co) => s + co.amount, 0);

  // Expiring compliance
  const now = new Date();
  const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const expiringComplianceDocs = await prisma.complianceDocument.count({
    where: {
      companyId,
      expirationDate: { lte: thirtyDays, gte: now },
    },
  });

  // Overdue lien waivers
  const overdueWaivers = await prisma.lienWaiver.count({
    where: { project: { companyId }, status: 'OVERDUE' },
  });

  // Unbilled work estimate
  const unbilledWork = totalContractValue - totalBilledToDate;

  // 30-day cash projection (simplified: expected payments from approved pay apps)
  const approvedPayApps = await prisma.payApplication.findMany({
    where: { project: { companyId }, status: 'APPROVED' },
  });
  const cashFlowProjection30Day = approvedPayApps.reduce((s, pa) => s + pa.currentPaymentDue, 0);

  res.json({
    data: {
      totalActiveProjects,
      totalContractValue,
      totalBilledToDate,
      totalRetainageHeld,
      totalOutstandingAR,
      avgDaysToPayment,
      pendingChangeOrders,
      pendingChangeOrderValue,
      expiringComplianceDocs,
      overdueWaivers,
      unbilledWork,
      cashFlowProjection30Day,
    },
  });
}));

// GET /api/dashboard/cash-flow — Monthly billing vs receipts
router.get('/cash-flow', asyncHandler(async (req, res) => {
  const companyId = req.user!.companyId;

  // Get all pay apps for the last 6 months
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

  const payApps = await prisma.payApplication.findMany({
    where: {
      project: { companyId },
      periodTo: { gte: sixMonthsAgo },
    },
    orderBy: { periodTo: 'asc' },
  });

  // Group by month
  const monthlyData = new Map<string, { billed: number; received: number }>();

  for (const pa of payApps) {
    const monthKey = pa.periodTo.toISOString().slice(0, 7);
    if (!monthlyData.has(monthKey)) {
      monthlyData.set(monthKey, { billed: 0, received: 0 });
    }
    const entry = monthlyData.get(monthKey)!;
    entry.billed += pa.currentPaymentDue;
    if (pa.status === 'PAID') {
      entry.received += pa.currentPaymentDue;
    }
  }

  const data = Array.from(monthlyData.entries()).map(([month, values]) => ({
    month,
    ...values,
  }));

  res.json({ data });
}));

export default router;
