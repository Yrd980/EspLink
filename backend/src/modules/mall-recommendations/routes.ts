import { Hono } from 'hono';
import { ApiError } from '../../lib/api-error';
import { emptyPage } from '../../lib/pagination';

export const mallRecommendationRoutes = new Hono()
  .get('/', (c) => c.json(emptyPage()))
  .get('/:slug', () => {
    throw new ApiError(404, 'not_found', 'Published mall recommendation was not found');
  });
