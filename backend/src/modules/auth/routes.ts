import { Hono } from 'hono';
import { requireUserPrincipal } from '../../lib/auth-guards';
import {
  serializeUserPrincipal,
  type AppVariables,
} from '../../lib/principals';

export const authRoutes = new Hono<{ Variables: AppVariables }>().get(
  '/me',
  requireUserPrincipal,
  (c) => c.json(serializeUserPrincipal(c.get('userPrincipal')!)),
);
