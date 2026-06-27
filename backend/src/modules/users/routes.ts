import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { AdminUserListQuerySchema } from '../../contracts/http';
import { ApiError } from '../../lib/api-error';
import { listAdminUsers } from './service';

export const userRoutes = new Hono().get(
  '/',
  zValidator('query', AdminUserListQuerySchema, (result) => {
    if (!result.success) {
      throw new ApiError(400, 'validation_failed', 'Query validation failed', {
        issues: result.error.issues,
      });
    }
  }),
  async (c) => {
    const query = c.req.valid('query');
    return c.json(await listAdminUsers(query));
  },
);
