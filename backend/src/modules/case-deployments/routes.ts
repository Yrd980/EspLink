import { Hono } from 'hono';
import { emptyPage } from '../../lib/pagination';

export const caseDeploymentRoutes = new Hono()
  .get('/', (c) => c.json(emptyPage()))
  .post('/', (c) =>
    c.json(
      {
        id: crypto.randomUUID(),
        status: 'queued',
      },
      202,
    ),
  );

export const deviceCaseDeploymentRoutes = new Hono()
  .get('/tasks/current', (c) => c.json({ task: null }))
  .post('/:id/status', (c) =>
    c.json({
      id: c.req.param('id'),
      accepted: true,
    }),
  );
