import express from 'express';
import adminAuth from '../middleware/adminAuth';
import { getSummary, getDailyStats, getStatsByKey, getStatsByModel, getLogs } from '../services/usageService';
import { success, paginated } from '../utils/response';

const router = express.Router();

router.use(adminAuth);

router.get('/summary', async (req, res, next) => {
  try {
    const data = await getSummary({ tenantId: typeof req.query.tenantId === 'string' ? req.query.tenantId : undefined });
    res.json(success(data));
  } catch (err) {
    next(err);
  }
});

router.get('/daily', async (req, res, next) => {
  try {
    const days = Math.min(90, Number.parseInt(String(req.query.days ?? '7'), 10) || 7);
    const data = await getDailyStats({ tenantId: typeof req.query.tenantId === 'string' ? req.query.tenantId : undefined, days });
    res.json(success(data));
  } catch (err) {
    next(err);
  }
});

router.get('/by-key/:keyId', async (req, res, next) => {
  try {
    const days = Math.min(90, Number.parseInt(String(req.query.days ?? '7'), 10) || 7);
    const data = await getStatsByKey(req.params.keyId, days);
    res.json(success(data));
  } catch (err) {
    next(err);
  }
});

router.get('/by-model', async (req, res, next) => {
  try {
    const days = Math.min(90, Number.parseInt(String(req.query.days ?? '30'), 10) || 30);
    const data = await getStatsByModel({ tenantId: typeof req.query.tenantId === 'string' ? req.query.tenantId : undefined, days });
    res.json(success(data));
  } catch (err) {
    next(err);
  }
});

router.get('/logs', async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
    const pageSize = Math.min(200, Number.parseInt(String(req.query.pageSize ?? '50'), 10) || 50);
    const { list, total } = await getLogs({
      tenantId: typeof req.query.tenantId === 'string' ? req.query.tenantId : undefined,
      keyId: typeof req.query.keyId === 'string' ? req.query.keyId : undefined,
      page,
      pageSize,
    });
    res.json(paginated(list, page, pageSize, total));
  } catch (err) {
    next(err);
  }
});

export default router;
