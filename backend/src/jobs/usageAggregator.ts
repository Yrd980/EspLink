import cron from 'node-cron';
import { and, eq, gte, lt, inArray } from 'drizzle-orm';
import { db } from '../config/database';
import { apiKeys, usageHourly, usageLogs } from '../db/schema';
import { runWithLease } from '../services/jobCoordinator';

async function aggregateHour(hourStart) {
  const hourEnd = new Date(hourStart.getTime() + 60 * 60 * 1000);

  const rows = await db
    .select({
      apiKeyId: usageLogs.apiKeyId,
      callCount: usageLogs.id,
      inputTokens: usageLogs.inputTokens,
      outputTokens: usageLogs.outputTokens,
      success: usageLogs.success,
    })
    .from(usageLogs)
    .where(and(gte(usageLogs.timestamp, hourStart), lt(usageLogs.timestamp, hourEnd), eq(usageLogs.apiKeyId, usageLogs.apiKeyId)));

  if (!rows.length) return;

  const groups = new Map();
  for (const row of rows) {
    if (!row.apiKeyId) continue;
    const existing = groups.get(row.apiKeyId) || { count: 0, input: 0, output: 0, ok: 0, fail: 0 };
    existing.count += 1;
    existing.input += row.inputTokens || 0;
    existing.output += row.outputTokens || 0;
    if (row.success) existing.ok += 1;
    else existing.fail += 1;
    groups.set(row.apiKeyId, existing);
  }

  const keyIds = [...groups.keys()];
  if (!keyIds.length) return;

  const keys = await db.select({ id: apiKeys.id, tenantId: apiKeys.tenantId }).from(apiKeys).where(inArray(apiKeys.id, keyIds));
  const keyTenantMap = Object.fromEntries(keys.map((k) => [k.id, k.tenantId]));

  for (const [apiKeyId, summary] of groups.entries()) {
    const tenantId = keyTenantMap[apiKeyId];
    if (!tenantId) continue;

    await db
      .insert(usageHourly)
      .values({
        apiKeyId,
        tenantId,
        hourTimestamp: hourStart,
        callCount: summary.count,
        inputTokens: summary.input,
        outputTokens: summary.output,
        successCount: summary.ok,
        failCount: summary.fail,
      })
      .onConflictDoUpdate({
        target: [usageHourly.apiKeyId, usageHourly.hourTimestamp],
        set: {
          tenantId,
          callCount: summary.count,
          inputTokens: summary.input,
          outputTokens: summary.output,
          successCount: summary.ok,
          failCount: summary.fail,
        },
      });
  }

  console.log(`[UsageAggregator] 聚合 ${hourStart.toISOString()} 的数据，${groups.size} 个 Key`);
}

function start() {
  cron.schedule('5 * * * *', async () => {
    try {
      const now = new Date();
      const lastHour = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() - 1);
      await runWithLease('usageAggregator', 10 * 60 * 1000, () => aggregateHour(lastHour));
    } catch (err) {
      console.error('[UsageAggregator] 错误:', (err as Error).message);
    }
  });
}

export default { start, aggregateHour };
