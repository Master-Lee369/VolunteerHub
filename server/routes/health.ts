import {Router, type Request, type Response} from 'express';
import {getDatabaseState, isDatabaseConnected} from '../config/db.ts';

const router = Router();

/**
 * GET /api/health
 * Reports API uptime and MongoDB connection state without exposing secrets.
 */
router.get('/', (_req: Request, res: Response) => {
  const connected = isDatabaseConnected();
  res.status(200).json({
    status: connected ? 'ok' : 'degraded',
    database: getDatabaseState(),
    timestamp: new Date().toISOString(),
  });
});

export default router;
