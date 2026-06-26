import type { AdminPermission } from '../contracts/enums';

export type AuthingTokenClaims = {
  sub: string;
  permissions: AdminPermission[];
  raw: Record<string, unknown>;
};

export type UserPrincipal = {
  type: 'user';
  userId: string;
  authingSubject: string;
  externalIdentityId: string;
  displayName: string | null;
  avatarUrl: string | null;
};

export type AdminPrincipal = {
  type: 'admin';
  userId: string;
  authingSubject: string;
  permissions: AdminPermission[];
};

export type DevicePrincipal = {
  type: 'device';
  deviceId: string;
  credentialId: string;
  hardwareId: string;
};

export type AppVariables = {
  requestId: string;
  userPrincipal?: UserPrincipal;
  adminPrincipal?: AdminPrincipal;
  devicePrincipal?: DevicePrincipal;
};

export function serializeUserPrincipal(principal: UserPrincipal) {
  return {
    user: {
      id: principal.userId,
      displayName: principal.displayName,
      avatarUrl: principal.avatarUrl,
    },
    externalIdentity: {
      id: principal.externalIdentityId,
      provider: 'authing',
      authingSubject: principal.authingSubject,
    },
  };
}

export function serializeAdminPrincipal(principal: AdminPrincipal) {
  return {
    admin: {
      userId: principal.userId,
      authingSubject: principal.authingSubject,
      permissions: principal.permissions,
    },
  };
}
