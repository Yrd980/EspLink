import { and, asc, desc, eq, gte, ilike, or, sql } from 'drizzle-orm';
import { db } from '../config/database';
import { apiKeys, devices, firmwareOtaAttempts, tenants, usageLogs } from '../db/schema';
import deviceWsManager from '../ws/deviceWsManager';
import { buildDeviceAdminList, buildDeviceAdminRow } from './deviceAdminReadModel';

async function listDevices({ tenantId, isOnline, isPaired, page = 1, pageSize = 20, search }: { tenantId?: string; isOnline?: string | boolean; isPaired?: string | boolean; page?: number; pageSize?: number; search?: string }) {
  const conditions = [];
  if (tenantId) conditions.push(eq(devices.tenantId, Number(tenantId)));
  if (isOnline !== undefined) conditions.push(eq(devices.isOnline, isOnline === 'true' || isOnline === true));
  if (isPaired !== undefined) conditions.push(eq(devices.isPaired, isPaired === 'true' || isPaired === true));
  if (search) {
    conditions.push(or(ilike(devices.macAddress, `%${search}%`), ilike(devices.name, `%${search}%`), ilike(devices.deviceId, `%${search}%`))!);
  }

  const where = conditions.length ? and(...conditions) : undefined;
  const [list, totalRows] = await Promise.all([
    db
      .select({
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
        api_key_id_join: apiKeys.id,
        api_key_name: apiKeys.name,
        api_key_is_active: apiKeys.isActive,
        tenant_id_join: tenants.id,
        tenant_name: tenants.name,
      })
      .from(devices)
      .leftJoin(apiKeys, eq(apiKeys.id, devices.apiKeyId))
      .leftJoin(tenants, eq(tenants.id, devices.tenantId))
      .where(where)
      .orderBy(desc(devices.lastSeen))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ count: sql<number>`count(*)`.mapWith(Number) }).from(devices).where(where),
  ]);

  return {
    list: buildDeviceAdminList(
      list.map((row) => ({
        ...row,
        api_key: row.api_key_id_join ? { id: row.api_key_id_join, name: row.api_key_name, is_active: row.api_key_is_active } : null,
        tenant: row.tenant_id_join ? { id: row.tenant_id_join, name: row.tenant_name } : null,
      })),
      { isConnected: deviceWsManager.isConnected }
    ),
    total: Number(totalRows[0]?.count || 0),
  };
}

async function getDevice(mac: string) {
  const [device] = await db
    .select({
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
      api_key_id_join: apiKeys.id,
      api_key_name: apiKeys.name,
      api_key_is_active: apiKeys.isActive,
      tenant_id_join: tenants.id,
      tenant_name: tenants.name,
    })
    .from(devices)
    .leftJoin(apiKeys, eq(apiKeys.id, devices.apiKeyId))
    .leftJoin(tenants, eq(tenants.id, devices.tenantId))
    .where(eq(devices.macAddress, mac))
    .limit(1);
  if (!device) return null;

  const [latestOtaAttempt] = await db
    .select({
      id: firmwareOtaAttempts.id,
      mac_address: firmwareOtaAttempts.macAddress,
      board_type: firmwareOtaAttempts.boardType,
      from_version: firmwareOtaAttempts.fromVersion,
      target_version: firmwareOtaAttempts.targetVersion,
      release_id: firmwareOtaAttempts.releaseId,
      status: firmwareOtaAttempts.status,
      error_code: firmwareOtaAttempts.errorCode,
      error_message: firmwareOtaAttempts.errorMessage,
      bytes_written: firmwareOtaAttempts.bytesWritten,
      started_at: firmwareOtaAttempts.startedAt,
      finished_at: firmwareOtaAttempts.finishedAt,
      created_at: firmwareOtaAttempts.createdAt,
      updated_at: firmwareOtaAttempts.updatedAt,
    })
    .from(firmwareOtaAttempts)
    .where(eq(firmwareOtaAttempts.macAddress, mac))
    .orderBy(desc(firmwareOtaAttempts.startedAt))
    .limit(1);

  const row = {
    ...device,
    api_key: device.api_key_id_join ? { id: device.api_key_id_join, name: device.api_key_name, is_active: device.api_key_is_active } : null,
    tenant: device.tenant_id_join ? { id: device.tenant_id_join, name: device.tenant_name } : null,
  };

  return {
    ...buildDeviceAdminRow(row, { wsConnected: deviceWsManager.isConnected(mac) }),
    latest_ota_attempt: latestOtaAttempt
      ? {
          ...latestOtaAttempt,
          id: latestOtaAttempt.id.toString(),
        }
      : null,
  };
}

async function registerDevice({ mac_address, device_id, firmware, name }: { mac_address: string; device_id?: string; firmware?: string; name?: string }) {
  const [existing] = await db.select({ macAddress: devices.macAddress }).from(devices).where(eq(devices.macAddress, mac_address)).limit(1);
  if (existing) {
    const [updated] = await db
      .update(devices)
      .set({
        ...(device_id ? { deviceId: device_id } : {}),
        ...(firmware ? { firmware } : {}),
        ...(name ? { name } : {}),
        lastSeen: new Date(),
        isOnline: true,
        updatedAt: new Date(),
      })
      .where(eq(devices.macAddress, mac_address))
      .returning();
    return updated;
  }

  const [row] = await db
    .insert(devices)
    .values({
      macAddress: mac_address,
      deviceId: device_id || null,
      firmware: firmware || null,
      name: name || null,
      lastSeen: new Date(),
      isOnline: true,
    })
    .returning();
  return row;
}

async function kickDevice(mac: string) {
  const [row] = await db.update(devices).set({ isOnline: false, updatedAt: new Date() }).where(eq(devices.macAddress, mac)).returning();
  return row;
}

async function unbindDevice(mac: string) {
  const [row] = await db
    .update(devices)
    .set({
      apiKeyId: null,
      tenantId: null,
      wechatUserId: null,
      isPaired: false,
      pairedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(devices.macAddress, mac))
    .returning();
  return row;
}

async function getDeviceStats(mac: string, days = 7) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const logs = await db
    .select({
      timestamp: usageLogs.timestamp,
      inputTokens: usageLogs.inputTokens,
      outputTokens: usageLogs.outputTokens,
      success: usageLogs.success,
    })
    .from(usageLogs)
    .where(and(eq(usageLogs.deviceMac, mac), gte(usageLogs.timestamp, since)))
    .orderBy(asc(usageLogs.timestamp));

  return {
    total_calls: logs.length,
    success_calls: logs.filter((l) => l.success).length,
    total_tokens: logs.reduce((s, l) => s + l.inputTokens + l.outputTokens, 0),
    logs,
  };
}

export { listDevices, getDevice, registerDevice, kickDevice, unbindDevice, getDeviceStats };
