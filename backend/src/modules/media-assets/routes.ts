import { Hono } from 'hono';
import { emptyPage } from '../../lib/pagination';

export const mediaAssetRoutes = new Hono().get('/', (c) => c.json(emptyPage()));

