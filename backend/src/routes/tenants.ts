import express from 'express';
import { count, desc, eq, ilike, sql } from 'drizzle-orm';
import { db } from '../config/database';
import { tenants, apiKeys, devices } from '../db/schema';
import adminAuth from '../middleware/adminAuth';
import { success, paginated, error } from '../utils/response';

const router = express.Router();

router.use(adminAuth);

function mapTenantRow(row: any) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    level: row.level,
    daily_limit: row.daily_limit,
    monthly_limit: row.monthly_limit,
    usage_alert_webhook: row.usage_alert_webhook,
    alert_threshold: row.alert_threshold,
    ai_model: row.ai_model,
    created_at: row.created_at,
    updated_at: row.updated_at,
    _count: {
      api_keys: row.api_keys_count,
      devices: row.devices_count,
    },
  };
}

router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
    const pageSize = Math.min(100, Number.parseInt(String(req.query.pageSize ?? '20'), 10) || 20);
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const where = search ? ilike(tenants.name, `%${search}%`) : undefined;

    const [list, total] = await Promise.all([
      db
        .select({
          id: tenants.id,
          name: tenants.name,
          level: tenants.level,
          daily_limit: tenants.dailyLimit,
          monthly_limit: tenants.monthlyLimit,
          usage_alert_webhook: tenants.usageAlertWebhook,
          alert_threshold: tenants.alertThreshold,
          ai_model: tenants.aiModel,
          created_at: tenants.createdAt,
          updated_at: tenants.updatedAt,
          api_keys_count: sql<number>`cast(count(distinct ${apiKeys.id}) as int)`,
          devices_count: sql<number>`cast(count(distinct ${devices.macAddress}) as int)`,
        })
        .from(tenants)
        .leftJoin(apiKeys, eq(apiKeys.tenantId, tenants.id))
        .leftJoin(devices, eq(devices.tenantId, tenants.id))
        .where(where)
        .groupBy(tenants.id)
        .orderBy(desc(tenants.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db.select({ count: count() }).from(tenants).where(where),
    ]);

    res.json(paginated(list.map(mapTenantRow), page, pageSize, Number(total[0]?.count || 0)));
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    const [row] = await db
      .select({
        id: tenants.id,
        name: tenants.name,
        level: tenants.level,
        daily_limit: tenants.dailyLimit,
        monthly_limit: tenants.monthlyLimit,
        usage_alert_webhook: tenants.usageAlertWebhook,
        alert_threshold: tenants.alertThreshold,
        ai_model: tenants.aiModel,
        created_at: tenants.createdAt,
        updated_at: tenants.updatedAt,
        api_keys_count: sql<number>`cast(count(distinct ${apiKeys.id}) as int)`,
        devices_count: sql<number>`cast(count(distinct ${devices.macAddress}) as int)`,
      })
      .from(tenants)
      .leftJoin(apiKeys, eq(apiKeys.tenantId, tenants.id))
      .leftJoin(devices, eq(devices.tenantId, tenants.id))
      .where(eq(tenants.id, id))
      .groupBy(tenants.id)
      .limit(1);

    const tenant = mapTenantRow(row);
    if (!tenant) return res.status(404).json(error(40401, '租户不存在'));
    res.json(success(tenant));
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, level, daily_limit, monthly_limit, usage_alert_webhook, alert_threshold, ai_model } = req.body || {};
    if (!name) return res.status(400).json(error(40000, '租户名称不能为空'));

    const [tenant] = await db
      .insert(tenants)
      .values({
        name,
        level: level || 'free',
        dailyLimit: daily_limit || 1000,
        monthlyLimit: monthly_limit || 10000,
        usageAlertWebhook: usage_alert_webhook || null,
        alertThreshold: alert_threshold ?? 0.8,
        aiModel: ai_model || null,
      })
      .returning();

    res.status(201).json(success(mapTenantRow(tenant)));
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { name, level, daily_limit, monthly_limit, usage_alert_webhook, alert_threshold, ai_model } = req.body || {};
    const data: Record<string, unknown> = {};
    if (name !== undefined) data.name = name;
    if (level !== undefined) data.level = level;
    if (daily_limit !== undefined) data.dailyLimit = daily_limit;
    if (monthly_limit !== undefined) data.monthlyLimit = monthly_limit;
    if (usage_alert_webhook !== undefined) data.usageAlertWebhook = usage_alert_webhook;
    if (alert_threshold !== undefined) data.alertThreshold = alert_threshold;
    if (ai_model !== undefined) data.aiModel = ai_model || null;
    data.updatedAt = new Date();

    const [tenant] = await db.update(tenants).set(data).where(eq(tenants.id, Number.parseInt(req.params.id, 10))).returning();
    res.json(success(mapTenantRow(tenant)));
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await db.delete(tenants).where(eq(tenants.id, Number.parseInt(req.params.id, 10)));
    res.json(success(null, '删除成功'));
  } catch (err) {
    next(err);
  }
});

export default router;
