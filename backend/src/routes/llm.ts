import express from 'express';
import { asc, eq } from 'drizzle-orm';
import { db } from '../config/database';
import { llmProviders } from '../db/schema';
import adminAuth from '../middleware/adminAuth';
import { getAllModels, PROVIDERS } from '../config/llmProviders';
import { success, error } from '../utils/response';

const router = express.Router();

router.use(adminAuth);

router.get('/models', (req, res) => {
  res.json(success(getAllModels()));
});

router.get('/providers', async (req, res, next) => {
  try {
    const rows = await db.select().from(llmProviders).orderBy(asc(llmProviders.provider));
    const result = Object.entries(PROVIDERS).map(([key, meta]) => {
      const providerMeta = meta as { name: string; models: Array<{ id: string; name: string }> };
      const row = rows.find((r) => r.provider === key);
      return {
        provider: key,
        name: providerMeta.name,
        models: providerMeta.models,
        is_configured: !!row,
        is_active: row?.isActive ?? false,
        id: row?.id ?? null,
        api_key_masked: row ? `${row.apiKey.slice(0, 6)}...${row.apiKey.slice(-4)}` : null,
        updated_at: row?.updatedAt ?? null,
      };
    });
    res.json(success(result));
  } catch (err) {
    next(err);
  }
});

router.put('/providers/:provider', async (req, res, next) => {
  try {
    const { provider } = req.params;
    if (!PROVIDERS[provider]) {
      return res.status(400).json(error(40000, '不支持的厂商'));
    }
    const { api_key, is_active } = req.body || {};
    if (!api_key) return res.status(400).json(error(40000, 'api_key 不能为空'));

    const [existing] = await db.select().from(llmProviders).where(eq(llmProviders.provider, provider)).limit(1);
    const row = existing
      ? (
          await db.update(llmProviders).set({ apiKey: api_key, isActive: is_active ?? true, updatedAt: new Date() }).where(eq(llmProviders.id, existing.id)).returning()
        )[0]
      : (
          await db.insert(llmProviders).values({ provider, apiKey: api_key, isActive: is_active ?? true }).returning()
        )[0];

    res.json(success(row));
  } catch (err) {
    next(err);
  }
});

router.patch('/providers/:provider/toggle', async (req, res, next) => {
  try {
    const [existing] = await db.select().from(llmProviders).where(eq(llmProviders.provider, req.params.provider)).limit(1);
    if (!existing) return res.status(404).json(error(40401, '尚未配置该厂商'));

    const [updated] = await db
      .update(llmProviders)
      .set({ isActive: !existing.isActive, updatedAt: new Date() })
      .where(eq(llmProviders.id, existing.id))
      .returning();
    res.json(success(updated));
  } catch (err) {
    next(err);
  }
});

export default router;
