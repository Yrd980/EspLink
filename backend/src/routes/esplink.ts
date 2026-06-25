import express from 'express';
import { eq } from 'drizzle-orm';
import wechatAuth from '../middleware/wechatAuth';
import * as svc from '../services/wechatService';
import * as deviceIdentityService from '../services/deviceIdentityService';
import * as deviceAbuseProtection from '../services/deviceAbuseProtection';
import * as otaCheckService from '../services/otaCheckService';
import * as otaResultService from '../services/otaResultService';
import { db } from '../config/database';
import { devices } from '../db/schema';
import policy from '../services/deviceCommandPolicy';
import commandRouter from '../services/deviceCommandRouter';

const router = express.Router();

import market from './market';
import mall from './mall';
import profile from './profile';

router.use('/market', market);
router.use('/mall', mall);
router.use('/profile', profile);

router.post('/auth/wechat', async (req, res, next) => {
  try {
    const { code } = req.body;
    if (!code) return res.status(400).json({ detail: 'code 不能为空' });
    const result = await svc.wechatLogin(code);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/ota/check', async (req, res, next) => {
  try {
    const { mac, board_type, firmware_version } = req.body;
    if (!mac) return res.status(400).json({ detail: 'mac 不能为空' });

    const identity = await deviceIdentityService.verifyBootRequest(req.body);
    if (!identity.allowed) {
      const denied = identity as { allowed: false; statusCode: number; reason: string };
      console.warn(`[DeviceIdentity] ota/check denied mac=${mac} reason=${denied.reason}`);
      return res.status(denied.statusCode || 403).json({ detail: denied.reason });
    }

    const registrationAllowed = await deviceAbuseProtection.checkOtaRegistrationRate({
      ip: req.ip,
      mac,
    });
    if (!registrationAllowed) {
      return res.status(429).json({ code: 42900, message: '请求过于频繁，请稍后再试' });
    }

    const result = await otaCheckService.checkBootReport({ mac, board_type, firmware_version });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/ota/result', async (req, res, next) => {
  try {
    const { mac } = req.body || {};
    if (!mac) return res.status(400).json({ detail: 'mac 不能为空' });

    const identity = await deviceIdentityService.verifyBootRequest(req.body);
    if (!identity.allowed) {
      const denied = identity as { allowed: false; statusCode: number; reason: string };
      console.warn(`[DeviceIdentity] ota/result denied mac=${mac} reason=${denied.reason}`);
      return res.status(denied.statusCode || 403).json({ detail: denied.reason });
    }

    const result = await otaResultService.recordOtaResult(req.body);
    res.json({ ok: true, id: Number(result.id), status: result.status });
  } catch (err: any) {
    if (err.code === 40000) return res.status(400).json({ detail: err.message });
    next(err);
  }
});

router.get('/device/list', wechatAuth, async (req, res, next) => {
  try {
    const devicesList = await svc.getDeviceList(req.wechatUser.userId);
    res.json({ devices: devicesList });
  } catch (err) {
    next(err);
  }
});

router.get('/device/lookup', wechatAuth, async (req, res, next) => {
  try {
    const { mac_suffix } = req.query;
    const suffix = Array.isArray(mac_suffix) ? mac_suffix[0] : mac_suffix;
    if (!suffix || String(suffix).length !== 6) {
      return res.status(400).json({ detail: 'mac_suffix 需为 6 位十六进制' });
    }
    const device = await svc.lookupDevice(String(suffix));
    res.json(device);
  } catch (err: any) {
    if (err.message === 'device not found or not online') {
      return res.status(404).json({ detail: err.message });
    }
    next(err);
  }
});

router.post('/device/bind', wechatAuth, async (req, res, next) => {
  try {
    const { mac } = req.body;
    if (!mac) return res.status(400).json({ detail: 'mac 不能为空' });
    await svc.bindDevice(mac, req.wechatUser.userId);
    res.json({ ok: true });
  } catch (err: any) {
    if (err.message === 'device already bound to another user') {
      return res.status(409).json({ detail: err.message });
    }
    next(err);
  }
});

router.post('/device/:mac/command', wechatAuth, async (req, res, next) => {
  try {
    const mac = String(req.params.mac).replace(/-/g, ':');
    const { payload } = req.body;
    const [device] = await db
      .select({
        mac_address: devices.macAddress,
        wechat_user_id: devices.wechatUserId,
        capabilities: devices.capabilities,
        is_online: devices.isOnline,
      })
      .from(devices)
      .where(eq(devices.macAddress, mac))
      .limit(1);

    const decision = policy.canSendCommand({
      actor: { type: 'wechat', userId: req.wechatUser.userId },
      device,
      payload,
    });

    if (!decision.allowed) {
      return res.status(decision.statusCode).json({ detail: decision.reason });
    }

    const result = await commandRouter.send(mac, payload);
    if (result.status === 'offline') return res.status(503).json({ detail: '设备当前不在线' });
    if (result.status === 'published') {
      return res.json({ ok: true, status: 'published' });
    }
    if (result.status !== 'delivered') {
      return res.status(502).json({ detail: result.reason || 'command_delivery_failed' });
    }
    res.json({ ok: true, status: 'delivered' });
  } catch (err) {
    next(err);
  }
});

export default router;
