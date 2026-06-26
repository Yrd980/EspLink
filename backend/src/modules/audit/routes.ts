import { Hono } from 'hono';
import { emptyPage } from '../../lib/pagination';

export const auditRoutes = new Hono().get('/logs', (c) => c.json(emptyPage()));

