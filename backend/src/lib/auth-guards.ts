import { createMiddleware } from 'hono/factory';
import { ApiError } from './api-error';

export const requireUserPrincipal = createMiddleware(async () => {
  throw new ApiError(401, 'unauthorized', 'User authentication is not wired yet');
});

export const requireAdminPrincipal = createMiddleware(async () => {
  throw new ApiError(401, 'unauthorized', 'Admin authentication is not wired yet');
});

export const requireDevicePrincipal = createMiddleware(async () => {
  throw new ApiError(401, 'unauthorized', 'Device credential authentication is not wired yet');
});

