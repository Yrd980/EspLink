import https from 'node:https';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { and, desc, eq, gt, isNull, like } from 'drizzle-orm';
import { db } from '../config/database';
import { devices, wechatUsers } from '../db/schema';
import { touchDevice } from '../utils/dbTime';
import * as DeviceCapability from './deviceCapability';

type DeviceRow = {
  mac_address: string;
  api_key_id: string | null;
  tenant_id: number | null;
  device_id: string | null;
  device_cert: string | null;
  name: string | null;
  firmware: string | null;
  last_seen: Date | null;
  is_online: boolean;
  is_paired: boolean;
  paired_at: Date | null;
  created_at: Date;
  updated_at: Date;
  device_key: string | null;
  board_type: string | null;
  capabilities: string | null;
  wechat_user_id: number | null;
};

const deviceProjection = {
  mac_address: devices.macAddress,
  api_key_id: devices.apiKeyId,
  tenant_id: devices.tenantId,
  device_id: devices.deviceId,
  device_cert: devices.deviceCert,
  name: devices.name,
  firmware: devices.firmware,
  last_seen: devices.lastSeen,
  is_online: devices.isOnline,
  is_paired: devices.isPaired,
  paired_at: devices.pairedAt,
  created_at: devices.createdAt,
  updated_at: devices.updatedAt,
  device_key: devices.deviceKey,
  board_type: devices.boardType,
  capabilities: devices.capabilities,
  wechat_user_id: devices.wechatUserId,
} as const;

function httpsGet(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => resolve(data));
      })
      .on('error', reject);
  });
}

async function code2openid(code: string): Promise<string> {
  const appid = process.env.WX_APPID;
  const secret = process.env.WX_SECRET;
  if (appid && secret) {
    const url = `https://api.weixin.qq.com/sns/jscode2session?appid=${appid}&secret=${secret}&js_code=${code}&grant_type=authorization_code`;
    const raw = await httpsGet(url);
    const data = JSON.parse(raw) as { errcode?: number; errmsg?: string; openid?: string };
    if (data.errcode) throw new Error(`WeChat: ${data.errmsg}`);
    return data.openid || '';
  }
  return `dev_${code}`;
}

async function wechatLogin(code: string) {
  const openid = await code2openid(code);
  const [existingUser] = await db
    .select({ id: wechatUsers.id, openid: wechatUsers.openid })
    .from(wechatUsers)
    .where(eq(wechatUsers.openid, openid))
    .limit(1);

  const user =
    existingUser ||
    (await db
      .insert(wechatUsers)
      .values({ openid })
      .returning({ id: wechatUsers.id, openid: wechatUsers.openid })
      .then((rows) => rows[0]));

  const token = jwt.sign(
    { type: 'wechat', userId: user.id, openid: user.openid },
    process.env.JWT_SECRET || 'xiaozhi-secret',
    { expiresIn: '30d' }
  );
  return { token, user_id: user.id };
}

async function bootRegister({ mac, board_type, firmware_version }: { mac?: string; board_type?: string; firmware_version?: string }) {
  if (!mac) throw new Error('mac is required');

  const [existingDevice] = await db
    .select(deviceProjection)
    .from(devices)
    .where(eq(devices.macAddress, mac))
    .limit(1);

  const device_key = existingDevice?.device_key || crypto.randomBytes(32).toString('hex');
  let device: DeviceRow;

  if (!existingDevice) {
    const [createdDevice] = await db
      .insert(devices)
      .values({
        macAddress: mac,
        boardType: board_type || null,
        firmware: firmware_version || null,
        deviceKey: device_key,
        isOnline: false,
      })
      .returning(deviceProjection);
    device = createdDevice;
  } else {
    const [updatedDevice] = await db
      .update(devices)
      .set({
        boardType: board_type || existingDevice.board_type,
        firmware: firmware_version || existingDevice.firmware,
        deviceKey: device_key,
      })
      .where(eq(devices.macAddress, mac))
      .returning(deviceProjection);
    device = updatedDevice;
  }

  await touchDevice(mac);
  return { device, device_key };
}

function macSuffixToColon(suffix: string) {
  const s = suffix.toUpperCase();
  return `${s.slice(0, 2)}:${s.slice(2, 4)}:${s.slice(4, 6)}`;
}

async function lookupDevice(macSuffix: string) {
  const colonSuffix = macSuffixToColon(macSuffix);
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
  const [d] = await db
    .select({
      mac_address: devices.macAddress,
      board_type: devices.boardType,
      is_online: devices.isOnline,
      wechat_user_id: devices.wechatUserId,
    })
    .from(devices)
    .where(
      and(
        like(devices.macAddress, `%${colonSuffix}`),
        gt(devices.lastSeen, fiveMinAgo),
        isNull(devices.wechatUserId)
      )
    )
    .limit(1);

  if (!d) throw new Error('device not found or not online');
  return {
    id: d.mac_address.replace(/:/g, '-'),
    mac: d.mac_address,
    board_type: d.board_type,
    is_bound: false,
    is_online: Boolean(d.is_online),
  };
}

async function bindDevice(mac: string, wechatUserId: number) {
  const [device] = await db
    .select({
      mac_address: devices.macAddress,
      wechat_user_id: devices.wechatUserId,
    })
    .from(devices)
    .where(eq(devices.macAddress, mac))
    .limit(1);

  if (!device) throw new Error('device not found');
  if (device.wechat_user_id && device.wechat_user_id !== wechatUserId) {
    throw new Error('device already bound to another user');
  }

  await db
    .update(devices)
    .set({ wechatUserId, isPaired: true, pairedAt: new Date() })
    .where(eq(devices.macAddress, mac));
}

async function getDeviceList(wechatUserId: number) {
  const rows = await db
    .select(deviceProjection)
    .from(devices)
    .where(eq(devices.wechatUserId, wechatUserId))
    .orderBy(desc(devices.createdAt));

  return rows.map((d) => ({
    id: d.mac_address.replace(/:/g, '-'),
    mac: d.mac_address,
    name: d.name || d.board_type || d.mac_address,
    board_type: d.board_type,
    firmware_version: d.firmware,
    capabilities: DeviceCapability.parseStoredCapabilities(d.capabilities),
    capability_summary: DeviceCapability.toClientCapabilitySummary(d),
    is_online: d.is_online,
    last_seen_at: d.last_seen,
  }));
}

export { wechatLogin, bootRegister, lookupDevice, bindDevice, getDeviceList };
