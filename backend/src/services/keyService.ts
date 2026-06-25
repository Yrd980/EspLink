import { and, count, desc, eq, ilike, sql } from 'drizzle-orm';
import { db } from '../config/database';
import { apiKeys, tenants } from '../db/schema';
import redis from '../config/redis';
import { generateApiKey } from '../utils/uuid';

type KeyListQuery = {
  tenantId?: string;
  isActive?: string | boolean;
  page?: number;
  pageSize?: number;
  search?: string;
};

type KeyUpdateInput = {
  name?: string;
  isActive?: boolean;
  dailyLimit?: number;
  monthlyLimit?: number;
  deviceLimit?: number;
  expiresAt?: string | null;
};

function notFoundError(message: string) {
  return Object.assign(new Error(message), { code: 'P2025' as const });
}

function mapKeyRow(row: Record<string, any> | undefined | null) {
  if (!row) return null;

  return {
    id: row.id,
    tenant_id: row.tenantId,
    tenant: row.tenantName ? { id: row.tenantId, name: row.tenantName } : null,
    name: row.name,
    mac_address: row.macAddress,
    device_limit: row.deviceLimit,
    daily_limit: row.dailyLimit,
    monthly_limit: row.monthlyLimit,
    used_today: row.usedToday,
    used_month: row.usedMonth,
    is_active: row.isActive,
    expires_at: row.expiresAt,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

async function listKeys({ tenantId, isActive, page = 1, pageSize = 20, search }: KeyListQuery) {
  const conditions = [];
  if (tenantId) conditions.push(eq(apiKeys.tenantId, Number(tenantId)));
  if (isActive !== undefined) conditions.push(eq(apiKeys.isActive, isActive === 'true' || isActive === true));
  if (search) conditions.push(ilike(apiKeys.name, `%${search}%`));

  const where = conditions.length ? and(...conditions) : undefined;
  const [list, totalRows] = await Promise.all([
    db
      .select({
        id: apiKeys.id,
        tenantId: apiKeys.tenantId,
        tenantName: tenants.name,
        name: apiKeys.name,
        macAddress: apiKeys.macAddress,
        deviceLimit: apiKeys.deviceLimit,
        dailyLimit: apiKeys.dailyLimit,
        monthlyLimit: apiKeys.monthlyLimit,
        usedToday: apiKeys.usedToday,
        usedMonth: apiKeys.usedMonth,
        isActive: apiKeys.isActive,
        expiresAt: apiKeys.expiresAt,
        createdAt: apiKeys.createdAt,
        updatedAt: apiKeys.updatedAt,
      })
      .from(apiKeys)
      .leftJoin(tenants, eq(tenants.id, apiKeys.tenantId))
      .where(where)
      .orderBy(desc(apiKeys.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ count: count() }).from(apiKeys).where(where),
  ]);

  return {
    list: list.map(mapKeyRow),
    total: Number(totalRows[0]?.count || 0),
  };
}

async function getKey(id: string) {
  const [row] = await db
    .select({
      id: apiKeys.id,
      tenantId: apiKeys.tenantId,
      tenantName: tenants.name,
      name: apiKeys.name,
      macAddress: apiKeys.macAddress,
      deviceLimit: apiKeys.deviceLimit,
      dailyLimit: apiKeys.dailyLimit,
      monthlyLimit: apiKeys.monthlyLimit,
      usedToday: apiKeys.usedToday,
      usedMonth: apiKeys.usedMonth,
      isActive: apiKeys.isActive,
      expiresAt: apiKeys.expiresAt,
      createdAt: apiKeys.createdAt,
      updatedAt: apiKeys.updatedAt,
    })
    .from(apiKeys)
    .leftJoin(tenants, eq(tenants.id, apiKeys.tenantId))
    .where(eq(apiKeys.id, id))
    .limit(1);

  return mapKeyRow(row);
}

async function createKey({ tenantId, name, deviceLimit, dailyLimit, monthlyLimit, expiresAt }: { tenantId: string; name?: string; deviceLimit?: number; dailyLimit?: number; monthlyLimit?: number; expiresAt?: string }) {
  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, Number(tenantId))).limit(1);
  if (!tenant) throw Object.assign(new Error('租户不存在'), { statusCode: 404, code: 40401 });

  const [row] = await db
    .insert(apiKeys)
    .values({
      id: generateApiKey(),
      tenantId: Number(tenantId),
      name: name || null,
      deviceLimit: deviceLimit || 1,
      dailyLimit: dailyLimit ?? tenant.dailyLimit,
      monthlyLimit: monthlyLimit ?? tenant.monthlyLimit,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    })
    .returning({ id: apiKeys.id });

  return getKey(row.id);
}

async function updateKey(id: string, updates: KeyUpdateInput) {
  const data: Record<string, unknown> = {};
  if (updates.name !== undefined) data.name = updates.name;
  if (updates.isActive !== undefined) data.isActive = updates.isActive;
  if (updates.dailyLimit !== undefined) data.dailyLimit = updates.dailyLimit;
  if (updates.monthlyLimit !== undefined) data.monthlyLimit = updates.monthlyLimit;
  if (updates.deviceLimit !== undefined) data.deviceLimit = updates.deviceLimit;
  if (updates.expiresAt !== undefined) data.expiresAt = updates.expiresAt ? new Date(updates.expiresAt) : null;
  data.updatedAt = new Date();

  const [updated] = await db.update(apiKeys).set(data).where(eq(apiKeys.id, id)).returning({ id: apiKeys.id });
  if (!updated) throw notFoundError('API Key不存在');

  await redis.del(`apikey:${id}`).catch(() => {});
  return getKey(id);
}

async function deleteKey(id: string) {
  const deleted = await db.delete(apiKeys).where(eq(apiKeys.id, id)).returning({ id: apiKeys.id });
  if (!deleted.length) throw notFoundError('API Key不存在');
  await redis.del(`apikey:${id}`).catch(() => {});
}

async function resetUsage(id: string) {
  const [updated] = await db
    .update(apiKeys)
    .set({ usedToday: 0, usedMonth: 0, updatedAt: new Date() })
    .where(eq(apiKeys.id, id))
    .returning({ id: apiKeys.id });
  if (!updated) throw notFoundError('API Key不存在');

  await redis.del(`apikey:${id}`).catch(() => {});
  return getKey(id);
}

async function incrementUsage(id: string, inputTokens = 0, outputTokens = 0) {
  await db
    .update(apiKeys)
    .set({
      usedToday: sql`${apiKeys.usedToday} + ${inputTokens + outputTokens}`,
      usedMonth: sql`${apiKeys.usedMonth} + ${inputTokens + outputTokens}`,
      updatedAt: new Date(),
    })
    .where(eq(apiKeys.id, id));

  await redis.del(`apikey:${id}`).catch(() => {});
}

export { listKeys, getKey, createKey, updateKey, deleteKey, resetUsage, incrementUsage };
