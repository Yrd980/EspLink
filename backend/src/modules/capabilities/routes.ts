import { Hono } from 'hono';

export const capabilityRoutes = new Hono().get('/registry', (c) =>
  c.json({
    capabilities: [],
  }),
);

