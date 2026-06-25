import express from 'express';
import adminAuth from '../middleware/adminAuth';
import { getOverview, getTopTenants, getActiveDevices } from '../services/operationService';
import { success } from '../utils/response';

const router = express.Router();

router.use(adminAuth);

router.get('/overview', async (req, res, next) => {
  try {
    res.json(success(await getOverview()));
  } catch (err) {
    next(err);
  }
});

router.get('/top-tenants', async (req, res, next) => {
  try {
    const limit = Math.min(20, Number.parseInt(String(req.query.limit ?? '10'), 10) || 10);
    res.json(success(await getTopTenants(limit)));
  } catch (err) {
    next(err);
  }
});

router.get('/active-devices', async (req, res, next) => {
  try {
    res.json(success(await getActiveDevices()));
  } catch (err) {
    next(err);
  }
});

export default router;
