import { and, asc, count, desc, eq, gte, inArray, isNotNull, sql } from 'drizzle-orm';
import { db } from '../config/database';
import { apiKeys, devices, tenants, usageHourly, usageLogs } from '../db/schema';

async function recordUsage({ apiKeyId, deviceMac, deviceId, model, inputTokens, outputTokens, latencyMs, success, errorMsg }: Record<string, unknown>) {
  const [row] = await db
    .insert(usageLogs)
    .values({
      apiKeyId: apiKeyId as string,
      deviceMac: (deviceMac as string) || null,
      deviceId: (deviceId as string) || null,
      model: (model as string) || null,
      inputTokens: Number(inputTokens) || 0,
      outputTokens: Number(outputTokens) || 0,
      latencyMs: latencyMs == null ? null : Number(latencyMs),
      success: success !== false,
      errorMsg: (errorMsg as string) || null,
    })
    .returning();
  return row;
}

async function getSummary({ tenantId }: { tenantId?: string } = {}) {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const keyWhere = tenantId ? eq(apiKeys.tenantId, Number(tenantId)) : undefined;
  const deviceWhere = tenantId ? eq(devices.tenantId, Number(tenantId)) : undefined;

  const [todayCount, monthCount, totalCount, onlineDevices, totalDevices, tenantCount] = await Promise.all([
    db.select({ count: count() }).from(usageLogs).where(and(keyWhere, gte(usageLogs.timestamp, todayStart))),
    db.select({ count: count() }).from(usageLogs).where(and(keyWhere, gte(usageLogs.timestamp, monthStart))),
    db.select({ count: count() }).from(usageLogs).where(keyWhere),
    db.select({ count: count() }).from(devices).where(and(eq(devices.isOnline, true), deviceWhere)),
    db.select({ count: count() }).from(devices).where(deviceWhere),
    db.select({ count: count() }).from(tenants),
  ]);

  return {
    today_calls: Number(todayCount[0]?.count || 0),
    month_calls: Number(monthCount[0]?.count || 0),
    total_calls: Number(totalCount[0]?.count || 0),
    online_count: Number(onlineDevices[0]?.count || 0),
    online_devices: Number(onlineDevices[0]?.count || 0),
    total_devices: Number(totalDevices[0]?.count || 0),
    tenant_count: Number(tenantCount[0]?.count || 0),
  };
}

async function getDailyStats({ tenantId, days = 7 }: { tenantId?: string; days?: number } = {}) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const hourlyData = await db
    .select({
      hourTimestamp: usageHourly.hourTimestamp,
      callCount: sql<number>`sum(${usageHourly.callCount})`.mapWith(Number),
      inputTokens: sql<number>`sum(${usageHourly.inputTokens})`.mapWith(Number),
      outputTokens: sql<number>`sum(${usageHourly.outputTokens})`.mapWith(Number),
    })
    .from(usageHourly)
    .where(and(gte(usageHourly.hourTimestamp, since), tenantId ? eq(usageHourly.tenantId, Number(tenantId)) : undefined))
    .groupBy(usageHourly.hourTimestamp)
    .orderBy(asc(usageHourly.hourTimestamp));

  if (hourlyData.length > 0) {
    const dailyMap: Record<string, { date: string; calls: number; input_tokens: number; output_tokens: number }> = {};
    for (const row of hourlyData) {
      const day = row.hourTimestamp.toISOString().slice(0, 10);
      if (!dailyMap[day]) dailyMap[day] = { date: day, calls: 0, input_tokens: 0, output_tokens: 0 };
      dailyMap[day].calls += row.callCount || 0;
      dailyMap[day].input_tokens += row.inputTokens || 0;
      dailyMap[day].output_tokens += row.outputTokens || 0;
    }
    return Object.values(dailyMap);
  }

  let apiKeyIds: string[] | undefined;
  if (tenantId) {
    const keys = await db.select({ id: apiKeys.id }).from(apiKeys).where(eq(apiKeys.tenantId, Number(tenantId)));
    apiKeyIds = keys.map((k) => k.id);
  }

  const logs = await db
    .select({
      timestamp: usageLogs.timestamp,
      inputTokens: usageLogs.inputTokens,
      outputTokens: usageLogs.outputTokens,
    })
    .from(usageLogs)
    .where(and(gte(usageLogs.timestamp, since), apiKeyIds ? inArray(usageLogs.apiKeyId, apiKeyIds) : undefined))
    .orderBy(asc(usageLogs.timestamp));

  const dailyMap: Record<string, { date: string; calls: number; input_tokens: number; output_tokens: number }> = {};
  for (const log of logs) {
    const day = log.timestamp.toISOString().slice(0, 10);
    if (!dailyMap[day]) dailyMap[day] = { date: day, calls: 0, input_tokens: 0, output_tokens: 0 };
    dailyMap[day].calls += 1;
    dailyMap[day].input_tokens += log.inputTokens || 0;
    dailyMap[day].output_tokens += log.outputTokens || 0;
  }
  return Object.values(dailyMap);
}

async function getStatsByKey(keyId: string, days = 7) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const rows = await db
    .select({
      callCount: sql<number>`sum(${usageHourly.callCount})`.mapWith(Number),
      inputTokens: sql<number>`sum(${usageHourly.inputTokens})`.mapWith(Number),
      outputTokens: sql<number>`sum(${usageHourly.outputTokens})`.mapWith(Number),
      failCount: sql<number>`sum(${usageHourly.failCount})`.mapWith(Number),
    })
    .from(usageHourly)
    .where(and(eq(usageHourly.apiKeyId, keyId), gte(usageHourly.hourTimestamp, since)));

  const row = (rows[0] || {}) as { callCount?: number; inputTokens?: number; outputTokens?: number; failCount?: number };
  return {
    calls: row.callCount || 0,
    input_tokens: row.inputTokens || 0,
    output_tokens: row.outputTokens || 0,
    fail_count: row.failCount || 0,
  };
}

async function getStatsByModel({ tenantId, days = 30 }: { tenantId?: string; days?: number } = {}) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  let apiKeyIds: string[] | undefined;
  if (tenantId) {
    const keys = await db.select({ id: apiKeys.id }).from(apiKeys).where(eq(apiKeys.tenantId, Number(tenantId)));
    apiKeyIds = keys.map((k) => k.id);
  }

  const where = and(gte(usageLogs.timestamp, since), isNotNull(usageLogs.model), apiKeyIds ? inArray(usageLogs.apiKeyId, apiKeyIds) : undefined);
  const groups = await db
    .select({
      model: usageLogs.model,
      count: count(),
    })
    .from(usageLogs)
    .where(where)
    .groupBy(usageLogs.model)
    .orderBy(desc(usageLogs.model));

  const total = groups.reduce((s, g: any) => s + Number(g.count || 0), 0);
  return groups.map((g) => ({
    model: g.model,
    count: Number(g.count || 0),
    percentage: total ? Math.round((Number(g.count || 0) / total) * 100) : 0,
  }));
}

async function getLogs({ tenantId, keyId, page = 1, pageSize = 50 }: { tenantId?: string; keyId?: string; page?: number; pageSize?: number }) {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const conditions = [gte(usageLogs.timestamp, sevenDaysAgo)];
  if (keyId) conditions.push(eq(usageLogs.apiKeyId, keyId));
  if (tenantId) conditions.push(eq(apiKeys.tenantId, Number(tenantId)));

  const where = conditions.length ? and(...conditions) : undefined;

  const [list, totalRows] = await Promise.all([
    db
      .select({
        id: usageLogs.id,
        api_key_id: usageLogs.apiKeyId,
        device_mac: usageLogs.deviceMac,
        device_id: usageLogs.deviceId,
        model: usageLogs.model,
        input_tokens: usageLogs.inputTokens,
        output_tokens: usageLogs.outputTokens,
        latency_ms: usageLogs.latencyMs,
        success: usageLogs.success,
        error_msg: usageLogs.errorMsg,
        timestamp: usageLogs.timestamp,
        api_key_id_join: apiKeys.id,
        api_key_name: apiKeys.name,
      })
      .from(usageLogs)
      .leftJoin(apiKeys, eq(apiKeys.id, usageLogs.apiKeyId))
      .where(where)
      .orderBy(desc(usageLogs.timestamp))
      .limit(Math.min(pageSize, 200))
      .offset((page - 1) * pageSize),
    db.select({ count: count() }).from(usageLogs).leftJoin(apiKeys, eq(apiKeys.id, usageLogs.apiKeyId)).where(where),
  ]);

  return {
    list: list.map((row: any) => ({
      id: row.id,
      api_key_id: row.api_key_id,
      device_mac: row.device_mac,
      device_id: row.device_id,
      model: row.model,
      input_tokens: row.input_tokens,
      output_tokens: row.output_tokens,
      latency_ms: row.latency_ms,
      success: row.success,
      error_msg: row.error_msg,
      timestamp: row.timestamp,
      api_key: row.api_key_id_join ? { id: row.api_key_id_join, name: row.api_key_name } : null,
    })),
    total: Number(totalRows[0]?.count || 0),
  };
}

export { recordUsage, getSummary, getDailyStats, getStatsByKey, getStatsByModel, getLogs };
