import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import {
  CaseCompatibilityQuerySchema,
  PublicCaseListQuerySchema,
} from '../../contracts/http';
import { ApiError } from '../../lib/api-error';
import { verifyAuthingAccessToken } from '../../lib/authing';
import { emptyPage } from '../../lib/pagination';
import { resolveUserPrincipal } from '../../lib/principal-resolver';
import type { AppVariables } from '../../lib/principals';
import { evaluateCaseCompatibility } from './compatibility';
import {
  getPublishedCaseDetail,
  listPublishedCases,
} from './service';

export const publicCaseRoutes = new Hono<{ Variables: AppVariables }>()
  .get(
    '/',
    zValidator('query', PublicCaseListQuerySchema, (result) => {
      if (!result.success) {
        throw new ApiError(400, 'validation_failed', 'Query validation failed', {
          issues: result.error.issues,
        });
      }
    }),
    async (c) => {
      const query = c.req.valid('query');
      return c.json(await listPublishedCases(query));
    },
  )
  .get(
    '/:slug/compatibility',
    zValidator('query', CaseCompatibilityQuerySchema, (result) => {
      if (!result.success) {
        throw new ApiError(400, 'validation_failed', 'Query validation failed', {
          issues: result.error.issues,
        });
      }
    }),
    async (c) => {
      const claims = await verifyAuthingAccessToken(c.req.header('authorization'));
      const principal = await resolveUserPrincipal(claims);
      const query = c.req.valid('query');

      c.set('userPrincipal', principal);

      return c.json(
        await evaluateCaseCompatibility({
          userId: principal.userId,
          slug: c.req.param('slug'),
          deviceId: query.deviceId,
        }),
      );
    },
  )
  .get('/:slug', async (c) => {
    return c.json(await getPublishedCaseDetail(c.req.param('slug')));
  });

export const adminCaseRoutes = new Hono().get('/', (c) => c.json(emptyPage()));
