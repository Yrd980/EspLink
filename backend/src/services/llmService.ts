import { OpenAI } from 'openai';
import { and, eq } from 'drizzle-orm';
import { db } from '../config/database';
import { apiKeys, devices, llmProviders, tenants, usageLogs } from '../db/schema';
import { PROVIDERS, getProviderForModel } from '../config/llmProviders';
import { incrementUsage } from './keyService';
import { checkAndAlert } from './alertService';

const DEFAULT_MODEL = process.env.DEFAULT_AI_MODEL || 'deepseek-chat';

function validateApiKeyForChat(apiKey: any) {
  if (!apiKey) throw new Error('API Key不存在');
  if (!apiKey.is_active) throw new Error('API Key已禁用');
  if (apiKey.expires_at && new Date() > new Date(apiKey.expires_at)) {
    throw new Error('API Key已过期');
  }
  if (apiKey.daily_limit !== null && apiKey.used_today >= apiKey.daily_limit) {
    throw new Error('今日额度已用完');
  }
  if (apiKey.monthly_limit !== null && apiKey.used_month >= apiKey.monthly_limit) {
    throw new Error('本月额度已用完');
  }
}

async function getActiveProvider(model: string) {
  const providerKey = getProviderForModel(model);
  if (!providerKey) throw new Error(`不支持的模型: ${model}`);

  const [config] = await db.select().from(llmProviders).where(and(eq(llmProviders.provider, providerKey), eq(llmProviders.isActive, true))).limit(1);
  if (!config) throw new Error(`厂商 ${providerKey} 未配置或已禁用`);

  return { config, providerKey };
}

async function accountUsage({ apiKeyId, mac, model, inputTokens, outputTokens, latencyMs, success, errorMsg }: any) {
  if (!apiKeyId) return;

  await db.insert(usageLogs).values({
    apiKeyId,
    deviceMac: mac || null,
    model,
    inputTokens,
    outputTokens,
    latencyMs,
    success,
    errorMsg,
  });

  await incrementUsage(apiKeyId, inputTokens, outputTokens);

  const [key] = await db
    .select({
      used_today: apiKeys.usedToday,
      tenant_id: apiKeys.tenantId,
      tenant_name: tenants.name,
      daily_limit: tenants.dailyLimit,
      alert_threshold: tenants.alertThreshold,
      usage_alert_webhook: tenants.usageAlertWebhook,
    })
    .from(apiKeys)
    .leftJoin(tenants, eq(tenants.id, apiKeys.tenantId))
    .where(eq(apiKeys.id, apiKeyId))
    .limit(1);

  if (key?.tenant_id) {
    await checkAndAlert(
      {
        id: key.tenant_id,
        name: key.tenant_name,
        daily_limit: key.daily_limit,
        alert_threshold: key.alert_threshold,
        usage_alert_webhook: key.usage_alert_webhook,
      },
      key.used_today
    ).catch(() => {});
  }
}

async function streamChat({ messages, model, mac, apiKeyId, onChunk, onDone, onError }: any) {
  const startTime = Date.now();
  let inputTokens = 0;
  let outputTokens = 0;
  let success = true;
  let errorMsg: string | null = null;

  try {
    const { config, providerKey } = await getActiveProvider(model);
    const client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: PROVIDERS[providerKey].baseURL,
    });

    const stream = await client.chat.completions.create({
      model,
      messages,
      stream: true,
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content || '';
      if (delta) onChunk(delta);
      if (chunk.usage) {
        inputTokens = chunk.usage.prompt_tokens || 0;
        outputTokens = chunk.usage.completion_tokens || 0;
      }
    }

    onDone({ inputTokens, outputTokens });
  } catch (err: any) {
    success = false;
    errorMsg = err.message;
    onError(err);
  } finally {
    await accountUsage({
      apiKeyId,
      mac,
      model,
      inputTokens,
      outputTokens,
      latencyMs: Date.now() - startTime,
      success,
      errorMsg,
    }).catch(() => {});
  }
}

async function getModelForDevice(mac: string) {
  const [device] = await db
    .select({
      api_key_id: devices.apiKeyId,
      api_key_id_join: apiKeys.id,
      api_key_is_active: apiKeys.isActive,
      api_key_expires_at: apiKeys.expiresAt,
      api_key_daily_limit: apiKeys.dailyLimit,
      api_key_monthly_limit: apiKeys.monthlyLimit,
      api_key_used_today: apiKeys.usedToday,
      api_key_used_month: apiKeys.usedMonth,
      tenant_ai_model: tenants.aiModel,
    })
    .from(devices)
    .leftJoin(apiKeys, eq(apiKeys.id, devices.apiKeyId))
    .leftJoin(tenants, eq(tenants.id, devices.tenantId))
    .where(eq(devices.macAddress, mac))
    .limit(1);

  if (device?.api_key_id) {
    validateApiKeyForChat({
      is_active: device.api_key_is_active,
      expires_at: device.api_key_expires_at,
      daily_limit: device.api_key_daily_limit,
      monthly_limit: device.api_key_monthly_limit,
      used_today: device.api_key_used_today,
      used_month: device.api_key_used_month,
    });
  }

  return {
    model: device?.tenant_ai_model || DEFAULT_MODEL,
    apiKeyId: device?.api_key_id || null,
  };
}

export { streamChat, getModelForDevice, DEFAULT_MODEL, accountUsage, validateApiKeyForChat };
