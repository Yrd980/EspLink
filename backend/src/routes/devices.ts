import express from 'express';
import { eq } from 'drizzle-orm';
import adminAuth from '../middleware/adminAuth';
import { listDevices, getDevice, registerDevice, kickDevice, unbindDevice, getDeviceStats } from '../services/deviceService';
import { success, paginated, error } from '../utils/response';
import { db } from '../config/database';
import { apiKeys, devices } from '../db/schema';

const router = express.Router();

router.post('/register', async (req, res, next) => {
  try {
    const { mac_address, device_id, firmware, name } = req.body || {};
    if (!mac_address) return res.status(400).json(error(40000, 'MAC地址不能为空'));

    const device = await registerDevice({ mac_address, device_id, firmware, name });
    res.json(success({ mac_address: device.macAddress, is_paired: device.isPaired, api_key_id: device.apiKeyId }));
  } catch (err) {
    next(err);
  }
});

router.use(adminAuth);

router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
    const pageSize = Math.min(100, Number.parseInt(String(req.query.pageSize ?? '20'), 10) || 20);
    const { list, total } = await listDevices({
      tenantId: typeof req.query.tenantId === 'string' ? req.query.tenantId : undefined,
      isOnline: typeof req.query.isOnline === 'string' ? req.query.isOnline : undefined,
      isPaired: typeof req.query.isPaired === 'string' ? req.query.isPaired : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      page,
      pageSize,
    });
    res.json(paginated(list, page, pageSize, total));
  } catch (err) {
    next(err);
  }
});

router.get('/:mac', async (req, res, next) => {
  try {
    const device = await getDevice(req.params.mac);
    if (!device) return res.status(404).json(error(40401, '设备不存在'));
    res.json(success(device));
  } catch (err) {
    next(err);
  }
});

router.get('/:mac/stats', async (req, res, next) => {
  try {
    const days = Math.min(30, Number.parseInt(String(req.query.days ?? '7'), 10) || 7);
    const stats = await getDeviceStats(req.params.mac, days);
    res.json(success(stats));
  } catch (err) {
    next(err);
  }
});

router.post('/:mac/kick', async (req, res, next) => {
  try {
    await kickDevice(req.params.mac);
    res.json(success(null, '设备已强制下线'));
  } catch (err) {
    next(err);
  }
});

router.post('/:mac/unbind', async (req, res, next) => {
  try {
    await unbindDevice(req.params.mac);
    res.json(success(null, '设备已解绑'));
  } catch (err) {
    next(err);
  }
});

router.post('/:mac/assign-key', async (req, res, next) => {
  try {
    const { api_key_id } = (req.body || {}) as { api_key_id?: string };
    if (!api_key_id) return res.status(400).json(error(40000, '必须指定API Key'));

    const [apiKey] = await db.select({ tenantId: apiKeys.tenantId }).from(apiKeys).where(eq(apiKeys.id, api_key_id)).limit(1);
    if (!apiKey) return res.status(404).json(error(40401, 'API Key 不存在'));

    const [device] = await db
      .update(devices)
      .set({ apiKeyId: api_key_id, tenantId: apiKey.tenantId })
      .where(eq(devices.macAddress, req.params.mac))
      .returning();
    res.json(success(device));
  } catch (err) {
    next(err);
  }
});

export default router;
