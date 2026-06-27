import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import {
  AdminMediaAssetListQuerySchema,
  CreateLocalMediaAssetRequestSchema,
  CreateMediaAssetRequestSchema,
} from '../../contracts/http';
import { ApiError } from '../../lib/api-error';
import type { AppVariables } from '../../lib/principals';
import { jsonValidator } from '../../lib/zod-validator';
import {
  createAdminMediaAsset,
  createLocalAdminMediaAsset,
  listAdminMediaAssets,
} from './service';

export const mediaAssetRoutes = new Hono<{ Variables: AppVariables }>()
  .get(
    '/',
    zValidator('query', AdminMediaAssetListQuerySchema, (result) => {
      if (!result.success) {
        throw new ApiError(400, 'validation_failed', 'Query validation failed', {
          issues: result.error.issues,
        });
      }
    }),
    async (c) => {
      const query = c.req.valid('query');
      return c.json(await listAdminMediaAssets(query));
    },
  )
  .post('/local', jsonValidator(CreateLocalMediaAssetRequestSchema), async (c) => {
    const principal = c.get('adminPrincipal')!;
    const body = c.req.valid('json');

    return c.json(
      await createLocalAdminMediaAsset({
        body,
        principal,
        requestId: c.get('requestId'),
      }),
      201,
    );
  })
  .post('/', jsonValidator(CreateMediaAssetRequestSchema), async (c) => {
    const principal = c.get('adminPrincipal')!;
    const body = c.req.valid('json');

    return c.json(
      await createAdminMediaAsset({
        body,
        principal,
        requestId: c.get('requestId'),
      }),
      201,
    );
  });
