import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { PublicCaseListQuerySchema } from '../../contracts/http';
import { ApiError } from '../../lib/api-error';
import { emptyPage } from '../../lib/pagination';
import {
  getPublishedCaseDetail,
  listPublishedCases,
} from './service';

export const publicCaseRoutes = new Hono()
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
  .get('/:slug', async (c) => {
    return c.json(await getPublishedCaseDetail(c.req.param('slug')));
  });

export const adminCaseRoutes = new Hono().get('/', (c) => c.json(emptyPage()));
