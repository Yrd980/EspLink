import { Hono } from 'hono';
import { emptyPage } from '../../lib/pagination';

export const userRoutes = new Hono().get('/', (c) => c.json(emptyPage()));

