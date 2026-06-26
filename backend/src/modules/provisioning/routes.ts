import { Hono } from 'hono';
import type { CreateProvisioningSessionResponse } from '../../contracts/http';
import type { AppVariables } from '../../lib/principals';
import { createProvisioningSession, PROVISIONING_SESSION_TTL_SECONDS } from './service';

export const provisioningRoutes = new Hono<{ Variables: AppVariables }>().post('/sessions', async (c) => {
  const principal = c.get('userPrincipal')!;
  const session = await createProvisioningSession(principal.userId);

  const response = {
    id: session.id,
    expiresAt: session.expiresAt.toISOString(),
    expiresInSeconds: PROVISIONING_SESSION_TTL_SECONDS,
  } satisfies CreateProvisioningSessionResponse;

  return c.json(response, 201);
});
