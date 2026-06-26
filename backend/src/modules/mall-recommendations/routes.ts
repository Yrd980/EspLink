import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import {
  AdminMallRecommendationListQuerySchema,
  CreateMallRecommendationRequestSchema,
  PublicMallRecommendationListQuerySchema,
  UpdateMallRecommendationRequestSchema,
} from '../../contracts/http';
import { ApiError } from '../../lib/api-error';
import type { AppVariables } from '../../lib/principals';
import { jsonValidator } from '../../lib/zod-validator';
import {
  createAdminRecommendation,
  getPublishedRecommendationDetail,
  listAdminRecommendations,
  listPublishedRecommendations,
  updateAdminRecommendation,
} from './service';

export const publicMallRecommendationRoutes = new Hono()
  .get(
    '/',
    zValidator('query', PublicMallRecommendationListQuerySchema, (result) => {
      if (!result.success) {
        throw new ApiError(400, 'validation_failed', 'Query validation failed', {
          issues: result.error.issues,
        });
      }
    }),
    async (c) => {
      const query = c.req.valid('query');
      return c.json(await listPublishedRecommendations(query));
    },
  )
  .get('/:slug', async (c) => {
    return c.json(await getPublishedRecommendationDetail(c.req.param('slug')));
  });

export const adminMallRecommendationRoutes = new Hono<{ Variables: AppVariables }>()
  .get(
    '/',
    zValidator('query', AdminMallRecommendationListQuerySchema, (result) => {
      if (!result.success) {
        throw new ApiError(400, 'validation_failed', 'Query validation failed', {
          issues: result.error.issues,
        });
      }
    }),
    async (c) => {
      const query = c.req.valid('query');
      return c.json(await listAdminRecommendations(query));
    },
  )
  .post('/', jsonValidator(CreateMallRecommendationRequestSchema), async (c) => {
    const principal = c.get('adminPrincipal')!;
    const body = c.req.valid('json');

    return c.json(
      await createAdminRecommendation({
        body,
        principal,
        requestId: c.get('requestId'),
      }),
      201,
    );
  })
  .patch('/:slug', jsonValidator(UpdateMallRecommendationRequestSchema), async (c) => {
    const principal = c.get('adminPrincipal')!;
    const body = c.req.valid('json');

    return c.json(
      await updateAdminRecommendation({
        slug: c.req.param('slug'),
        body,
        principal,
        requestId: c.get('requestId'),
      }),
    );
  });
