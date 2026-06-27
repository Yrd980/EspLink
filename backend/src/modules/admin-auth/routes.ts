import { Hono } from 'hono';
import { AdminAuthTokenRequestSchema } from '../../contracts/http';
import { env } from '../../env';
import { ApiError } from '../../lib/api-error';
import { requireAdminPrincipal } from '../../lib/auth-guards';
import { jsonValidator } from '../../lib/zod-validator';
import {
  serializeAdminPrincipal,
  type AppVariables,
} from '../../lib/principals';

type AuthingTokenResponse = {
  access_token?: unknown;
  error?: unknown;
  error_description?: unknown;
};

const AUTHING_TOKEN_EXCHANGE_TIMEOUT_MS = 15000;

function getAuthingTokenEndpoint() {
  if (!env.AUTHING_ISSUER || !env.AUTHING_CLIENT_ID || !env.AUTHING_CLIENT_SECRET) {
    throw new ApiError(401, 'unauthorized', 'Authing admin code exchange is not configured');
  }

  return {
    clientId: env.AUTHING_CLIENT_ID,
    clientSecret: env.AUTHING_CLIENT_SECRET,
    tokenEndpoint: env.AUTHING_TOKEN_ENDPOINT ?? `${env.AUTHING_ISSUER.replace(/\/+$/, '')}/token`,
  };
}

export const adminAuthRoutes = new Hono<{ Variables: AppVariables }>()
  .post('/token', jsonValidator(AdminAuthTokenRequestSchema), async (c) => {
    const config = getAuthingTokenEndpoint();
    const input = c.req.valid('json');
    const body = new URLSearchParams();

    body.set('grant_type', 'authorization_code');
    body.set('client_id', config.clientId);
    body.set('client_secret', config.clientSecret);
    body.set('code', input.code);
    body.set('redirect_uri', input.redirectUri);
    body.set('code_verifier', input.codeVerifier);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), AUTHING_TOKEN_EXCHANGE_TIMEOUT_MS);
    let response: Response;

    try {
      response = await fetch(config.tokenEndpoint, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new ApiError(401, 'unauthorized', 'Authing token exchange timed out');
      }

      throw new ApiError(
        401,
        'unauthorized',
        error instanceof Error ? error.message : 'Authing token exchange request failed',
      );
    } finally {
      clearTimeout(timeoutId);
    }

    const tokenResponse = await response.json() as AuthingTokenResponse;

    if (!response.ok || typeof tokenResponse.access_token !== 'string') {
      const authingError = typeof tokenResponse.error === 'string'
        ? tokenResponse.error
        : 'token_exchange_failed';
      const description = typeof tokenResponse.error_description === 'string'
        ? tokenResponse.error_description
        : response.statusText;

      throw new ApiError(401, 'unauthorized', `${authingError}: ${description}`);
    }

    return c.json({ accessToken: tokenResponse.access_token });
  })
  .get(
    '/me',
    requireAdminPrincipal,
    (c) => c.json(serializeAdminPrincipal(c.get('adminPrincipal')!)),
  );
