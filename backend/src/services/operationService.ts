import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { db } from '../config/database';
import { apiKeys, devices, tenants, usageHourly, usageLogs } from '../db/schema';

async function getOverview() {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [tenantCount, keyCount, deviceCount, onlineCount, todayPaired, todayCalls, monthCalls] = await Promise.all([
    db.select({ count: sql<number>`count(*)`.mapWith(Number) }).from(tenants),
    db.select({ count: sql<number>`count(*)`.mapWith(Number) }).from(apiKeys).where(eq(apiKeys.isActive, true)),
    db.select({ count: sql<number>`count(*)`.mapWith(Number) }).from(devices),
    db.select({ count: sql<number>`count(*)`.mapWith(Number) }).from(devices).where(eq(devices.isOnline, true)),
    db.select({ count: sql<number>`count(*)`.mapWith(Number) }).from(devices).where(and(eq(devices.isPaired, true), gte(devices.pairedAt, todayStart))),
    db.select({ count: sql<number>`count(*)`.mapWith(Number) }).from(usageLogs).where(gte(usageLogs.timestamp, todayStart)),
    db.select({ count: sql<number>`count(*)`.mapWith(Number) }).from(usageLogs).where(gte(usageLogs.timestamp, monthStart)),
  ]);

  return {
    tenant_count: tenantCount[0]?.count || 0,
    active_key_count: keyCount[0]?.count || 0,
    device_count: deviceCount[0]?.count || 0,
    online_count: onlineCount[0]?.count || 0,
    today_paired: todayPaired[0]?.count || 0,
    today_calls: todayCalls[0]?.count || 0,
    month_calls: monthCalls[0]?.count || 0,
  };
}

async function getTopTenants(limit = 10) {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const rows = await db
    .select({
      tenantId: usageHourly.tenantId,
      callCount: sql<number>`sum(${usageHourly.callCount})`.mapWith(Number),
    })
    .from(usageHourly)
    .where(gte(usageHourly.hourTimestamp, monthStart))
    .groupBy(usageHourly.tenantId)
    .orderBy(desc(sql<number>`sum(${usageHourly.callCount})`))
    .limit(limit);

  if (!rows.length) return [];

  const tenantIds = rows.map((r) => r.tenantId);
  const tenantRows = await db.select().from(tenants).where(inArray(tenants.id, tenantIds));
  const tenantMap = Object.fromEntries(tenantRows.map((t) => [t.id, t]));

  return rows.map((r) => ({
    ...(tenantMap[r.tenantId] || null),
    month_calls: r.callCount || 0,
  }));
}

async function getActiveDevices() {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const active = await db.select({ count: sql<number>`count(*)`.mapWith(Number) }).from(devices).where(gte(devices.lastSeen, monthStart));
  const total = await db.select({ count: sql<number>`count(*)`.mapWith(Number) }).from(devices);

  return { active_this_month: active[0]?.count || 0, total: total[0]?.count || 0 };
}

export { getOverview, getTopTenants, getActiveDevices };
