import { createMiddleware } from 'hono/factory';
import type { AdminPermission } from '../contracts/enums';
import { db, schema } from '../db';
import { ApiError } from './api-error';
import { verifyAuthingAccessToken } from './authing';
import { verifyDeviceCredential } from './device-credentials';
import { resolveUserPrincipal } from './principal-resolver';
import type { AppVariables } from './principals';

export const requireUserPrincipal = createMiddleware<{ Variables: AppVariables }>(async (c, next) => {
  const claims = await verifyAuthingAccessToken(c.req.header('authorization'));
  const principal = await resolveUserPrincipal(claims);

  c.set('userPrincipal', principal);
  await next();
});

export const requireAdminPrincipal = createMiddleware<{ Variables: AppVariables }>(async (c, next) => {
  const claims = await verifyAuthingAccessToken(c.req.header('authorization'));
  const principal = await resolveUserPrincipal(claims);

  c.set('userPrincipal', principal);
  c.set('adminPrincipal', {
    type: 'admin',
    userId: principal.userId,
    authingSubject: principal.authingSubject,
    permissions: claims.permissions,
  });
  await next();
});

export function requireAdminPermission(permission: AdminPermission) {
  return createMiddleware<{ Variables: AppVariables }>(async (c, next) => {
    const claims = await verifyAuthingAccessToken(c.req.header('authorization'));
    const principal = await resolveUserPrincipal(claims);

    c.set('userPrincipal', principal);

    const adminPrincipal = {
      type: 'admin' as const,
      userId: principal.userId,
      authingSubject: principal.authingSubject,
      permissions: claims.permissions,
    };

    c.set('adminPrincipal', adminPrincipal);

    if (!adminPrincipal.permissions.includes(permission)) {
      await db.insert(schema.auditLogs).values({
        actorUserId: principal.userId,
        authingSubject: principal.authingSubject,
        permission,
        action: 'admin.permission_denied',
        targetType: 'admin_route',
        targetId: c.req.path,
        after: {
          method: c.req.method,
          path: c.req.path,
          requiredPermission: permission,
          grantedPermissions: adminPrincipal.permissions,
        },
        requestId: c.get('requestId'),
      });

      throw new ApiError(403, 'forbidden', `Admin permission is required: ${permission}`, {
        permission,
      });
    }

    await next();
  });
}

export const requireDevicePrincipal = createMiddleware<{ Variables: AppVariables }>(async (c, next) => {
  const principal = await verifyDeviceCredential(c.req.header('authorization'));

  c.set('devicePrincipal', principal);
  await next();
});
