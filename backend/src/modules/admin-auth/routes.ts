import { Hono } from 'hono';
import { requireAdminPrincipal } from '../../lib/auth-guards';
import {
  serializeAdminPrincipal,
  type AppVariables,
} from '../../lib/principals';

export const adminAuthRoutes = new Hono<{ Variables: AppVariables }>().get(
  '/me',
  requireAdminPrincipal,
  (c) => c.json(serializeAdminPrincipal(c.get('adminPrincipal')!)),
);
