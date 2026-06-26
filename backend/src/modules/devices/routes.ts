import { Hono } from 'hono';
import { emptyPage } from '../../lib/pagination';

export const deviceRoutes = new Hono().get('/', (c) => c.json(emptyPage()));

