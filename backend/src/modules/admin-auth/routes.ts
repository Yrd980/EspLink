import { Hono } from 'hono';
import { AdminAuthTokenRequestSchema } from '../../contracts/http';
import { exchangeAuthingAuthorizationCode } from '../../lib/authing-code-exchange';
import { requireAdminPrincipal } from '../../lib/auth-guards';
import { jsonValidator } from '../../lib/zod-validator';
import {
  serializeAdminPrincipal,
  type AppVariables,
} from '../../lib/principals';

export const adminAuthRoutes = new Hono<{ Variables: AppVariables }>()
  .post('/token', jsonValidator(AdminAuthTokenRequestSchema), async (c) => {
    const input = c.req.valid('json');
    const accessToken = await exchangeAuthingAuthorizationCode({
      ...input,
      context: 'admin',
    });

    return c.json({ accessToken });
  })
  .get(
    '/me',
    requireAdminPrincipal,
    (c) => c.json(serializeAdminPrincipal(c.get('adminPrincipal')!)),
  );
