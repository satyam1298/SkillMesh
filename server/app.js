import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import authRoutes from './routes/auth.js';
import overviewRoutes from './routes/overview.js';
import topologyRoutes from './routes/topology.js';
import deploymentRoutes from './routes/deployments.js';
import incidentRoutes from './routes/incidents.js';
import runbookRoutes from './routes/runbooks.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();
  const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
  app.use(cors({ origin: allowedOrigin }));
  app.use(express.json({ limit: '1mb' }));
  if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', app: 'InfraPulse' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/overview', overviewRoutes);
  app.use('/api/topology', topologyRoutes);
  app.use('/api/deployments', deploymentRoutes);
  app.use('/api/incidents', incidentRoutes);
  app.use('/api/runbooks', runbookRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
