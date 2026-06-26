import { Hono } from 'hono';
import { ApiError } from '../../lib/api-error';

export const adminAuthRoutes = new Hono().get('/me', () => {
  throw new ApiError(401, 'unauthorized', 'Admin authentication is required');
});

