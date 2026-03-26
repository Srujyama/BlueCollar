import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

import { errorHandler, notFound } from './middleware/errorHandler.js';
import { requestLogger } from './middleware/requestLogger.js';
import authRoutes from './routes/auth.js';
import projectRoutes from './routes/projects.js';
import payAppRoutes from './routes/payApplications.js';
import changeOrderRoutes from './routes/changeOrders.js';
import complianceRoutes from './routes/compliance.js';
import lienWaiverRoutes from './routes/lienWaivers.js';
import receivableRoutes from './routes/receivables.js';
import dashboardRoutes from './routes/dashboard.js';
import activityRoutes from './routes/activities.js';
import agentRoutes from './routes/agent.js';
import settingsRoutes from './routes/settings.js';

const app = express();
const PORT = process.env.PORT || 3001;

// ─── Global Middleware ───
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(requestLogger);

// ─── Health Check ───
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'bobby-api',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

// ─── API Routes ───
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/pay-applications', payAppRoutes);
app.use('/api/change-orders', changeOrderRoutes);
app.use('/api/compliance', complianceRoutes);
app.use('/api/lien-waivers', lienWaiverRoutes);
app.use('/api/receivables', receivableRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/activities', activityRoutes);
app.use('/api/agent', agentRoutes);
app.use('/api/settings', settingsRoutes);

// ─── Error Handling ───
app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`[Bobby API] Server running on port ${PORT}`);
  console.log(`[Bobby API] Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`[Bobby API] Health check: http://localhost:${PORT}/api/health`);
});

export default app;
