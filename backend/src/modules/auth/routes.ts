import { Hono } from 'hono';
import { AuthTokenRequestSchema } from '../../contracts/http';
import { exchangeAuthingAuthorizationCode } from '../../lib/authing-code-exchange';
import { requireUserPrincipal } from '../../lib/auth-guards';
import { jsonValidator } from '../../lib/zod-validator';
import {
  serializeUserPrincipal,
  type AppVariables,
} from '../../lib/principals';

export const authRoutes = new Hono<{ Variables: AppVariables }>()
  .post('/token', jsonValidator(AuthTokenRequestSchema), async (c) => {
    const input = c.req.valid('json');
    const accessToken = await exchangeAuthingAuthorizationCode({
      ...input,
      context: 'user',
    });

    return c.json({ accessToken });
  })
  .get(
    '/me',
    requireUserPrincipal,
    (c) => c.json(serializeUserPrincipal(c.get('userPrincipal')!)),
  );
