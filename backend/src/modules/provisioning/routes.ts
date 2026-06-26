import { Hono } from 'hono';

export const provisioningRoutes = new Hono().post('/sessions', (c) =>
  c.json(
    {
      id: crypto.randomUUID(),
      expiresInSeconds: 600,
    },
    201,
  ),
);

