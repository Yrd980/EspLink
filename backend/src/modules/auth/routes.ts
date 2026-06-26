import { Hono } from 'hono';
import { ApiError } from '../../lib/api-error';

export const authRoutes = new Hono().get('/me', () => {
  throw new ApiError(401, 'unauthorized', 'Authentication is required');
});

