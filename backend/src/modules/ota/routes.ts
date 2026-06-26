import { Hono } from 'hono';
import { emptyPage } from '../../lib/pagination';

export const otaRoutes = new Hono()
  .get('/releases', (c) => c.json(emptyPage()))
  .get('/tasks/current', (c) => c.json({ task: null }));

export const adminOtaRoutes = new Hono().get('/releases', (c) => c.json(emptyPage()));

export const deviceOtaRoutes = new Hono().get('/tasks/current', (c) => c.json({ task: null }));
