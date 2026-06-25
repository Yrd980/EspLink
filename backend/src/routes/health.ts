import express from 'express';
import { sql } from 'drizzle-orm';
import { db } from '../config/database';
import redis from '../config/redis';

const router = express.Router();

router.get('/', (_req, res) => {
  res.json({ code: 0, data: { status: 'ok', uptime: process.uptime() }, message: 'success' });
});

router.get('/ready', async (_req, res) => {
  const checks = { db: false, redis: false };

  try {
    await db.execute(sql`SELECT 1`);
    checks.db = true;
  } catch {}

  try {
    await redis.ping();
    checks.redis = true;
  } catch {}

  const ready = checks.db;
  res.status(ready ? 200 : 503).json({
    code: ready ? 0 : 50300,
    data: checks,
    message: ready ? 'ready' : 'not ready',
  });
});

export default router;
