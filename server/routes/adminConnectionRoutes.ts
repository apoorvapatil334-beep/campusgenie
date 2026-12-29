import { Router } from 'express';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import {
  getConnectionsStatusSnapshot,
  testMongoConnection,
  testPineconeConnection,
} from '../services/connectionService.js';

export const adminConnectionRouter = Router();

const adminConnectionLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
});

adminConnectionRouter.use(
  '/admin/connections',
  adminConnectionLimiter,
  requireFirebaseAuth,
  requireAdmin,
);

adminConnectionRouter.get('/admin/connections/status', (_req, res) => {
  const snapshot = getConnectionsStatusSnapshot();
  return res.status(200).json(snapshot);
});

adminConnectionRouter.post('/admin/connections/mongodb/test', async (_req, res, next) => {
  try {
    const service = await testMongoConnection();
    return res.status(200).json({
      ok: service.status === 'CONNECTED',
      service,
    });
  } catch (err) {
    next(err);
  }
});

adminConnectionRouter.post('/admin/connections/pinecone/test', async (_req, res, next) => {
  try {
    const service = await testPineconeConnection();
    return res.status(200).json({
      ok: service.status === 'CONNECTED',
      service,
    });
  } catch (err) {
    next(err);
  }
});
