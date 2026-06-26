import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { AuditLogListQuerySchema } from '../../contracts/http';
import { ApiError } from '../../lib/api-error';
import { listAuditLogs } from './service';

export const auditRoutes = new Hono().get(
  '/logs',
  zValidator('query', AuditLogListQuerySchema, (result) => {
    if (!result.success) {
      throw new ApiError(400, 'validation_failed', 'Query validation failed', {
        issues: result.error.issues,
      });
    }
  }),
  async (c) => {
    const query = c.req.valid('query');
    return c.json(await listAuditLogs(query));
  },
);
