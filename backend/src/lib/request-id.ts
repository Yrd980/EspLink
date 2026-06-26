import { createMiddleware } from 'hono/factory';
import { randomUUID } from 'node:crypto';

export const requestId = createMiddleware(async (c, next) => {
  const requestId = c.req.header('x-request-id') ?? randomUUID();
  c.set('requestId', requestId);
  await next();
  c.header('x-request-id', requestId);
});

