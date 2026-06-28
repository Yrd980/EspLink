import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { z } from 'zod';
import { env } from '../env';
import {
  AdminPermissionSchema,
  type AdminPermission,
} from '../contracts/enums';
import { ApiError } from './api-error';
import type { AuthingTokenClaims } from './principals';

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;

function defaultJwksUri(issuer: string) {
  const normalizedIssuer = issuer.endsWith('/') ? issuer : `${issuer}/`;
  return new URL('.well-known/jwks.json', normalizedIssuer).toString();
}

function getAuthingConfig() {
  if (!env.AUTHING_ISSUER || !env.AUTHING_AUDIENCE) {
    throw new ApiError(401, 'unauthorized', 'Authing verification is not configured');
  }

  return {
    issuer: env.AUTHING_ISSUER,
    audience: env.AUTHING_AUDIENCE,
    jwksUri: env.AUTHING_JWKS_URI ?? defaultJwksUri(env.AUTHING_ISSUER),
    algorithms: env.AUTHING_ALGORITHMS.split(',').map((value) => value.trim()).filter(Boolean),
    permissionClaim: env.AUTHING_PERMISSION_CLAIM,
  };
}

function getBearerToken(authorization: string | undefined) {
  const match = authorization?.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    throw new ApiError(401, 'unauthorized', 'Bearer access token is required');
  }

  return match[1];
}

function readDevPermissions() {
  return readStringArrayClaim(env.DEV_AUTH_PERMISSIONS).filter(
    (permission): permission is AdminPermission => AdminPermissionSchema.safeParse(permission).success,
  );
}

function verifyDevelopmentToken(token: string): AuthingTokenClaims | null {
  if (env.NODE_ENV === 'production' || !env.DEV_AUTH_TOKEN || token !== env.DEV_AUTH_TOKEN) {
    return null;
  }

  return {
    sub: env.DEV_AUTH_SUBJECT,
    permissions: readDevPermissions(),
    raw: {
      sub: env.DEV_AUTH_SUBJECT,
      name: 'EspLink development user',
      permissions: readDevPermissions(),
    },
  };
}

function getJwks(jwksUri: string) {
  jwks ??= createRemoteJWKSet(new URL(jwksUri));
  return jwks;
}

function readStringArrayClaim(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string');
  }

  if (typeof value === 'string') {
    return value
      .split(/[,\s]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

const AuthingAdminScopeToPermission: Record<string, AdminPermission> = {
  cases_manage: 'cases:manage',
  recommendations_manage: 'recommendations:manage',
  devices_read: 'devices:read',
  devices_manage: 'devices:manage',
  ota_manage: 'ota:manage',
  users_read: 'users:read',
  audit_read: 'audit:read',
};

function normalizeAdminPermission(permission: string): string {
  return AuthingAdminScopeToPermission[permission] ?? permission;
}

function readPermissionClaims(payload: JWTPayload, permissionClaim: string): AdminPermission[] {
  const rawPermissions = new Set([
    ...readStringArrayClaim(payload[permissionClaim]),
    ...readStringArrayClaim(payload.scope),
    ...readStringArrayClaim(payload.scp),
  ]);

  return [...rawPermissions]
    .map(normalizeAdminPermission)
    .filter((permission): permission is AdminPermission => {
      return AdminPermissionSchema.safeParse(permission).success;
    });
}

export function readAuthingProfile(claims: AuthingTokenClaims) {
  const profileSchema = z.object({
    name: z.string().optional(),
    nickname: z.string().optional(),
    preferred_username: z.string().optional(),
    picture: z.string().url().optional(),
    avatar: z.string().url().optional(),
  });

  const profile = profileSchema.passthrough().parse(claims.raw);

  return {
    displayName: profile.name ?? profile.nickname ?? profile.preferred_username ?? null,
    avatarUrl: profile.picture ?? profile.avatar ?? null,
  };
}

export async function verifyAuthingAccessToken(authorization: string | undefined): Promise<AuthingTokenClaims> {
  const token = getBearerToken(authorization);
  const developmentClaims = verifyDevelopmentToken(token);

  if (developmentClaims) {
    return developmentClaims;
  }

  const config = getAuthingConfig();

  try {
    const result = await jwtVerify(token, getJwks(config.jwksUri), {
      issuer: config.issuer,
      audience: config.audience,
      algorithms: config.algorithms,
    });

    if (!result.payload.sub) {
      throw new ApiError(401, 'unauthorized', 'Authing token subject is required');
    }

    return {
      sub: result.payload.sub,
      permissions: readPermissionClaims(result.payload, config.permissionClaim),
      raw: result.payload as Record<string, unknown>,
    };
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    throw new ApiError(401, 'unauthorized', 'Authing access token is invalid');
  }
}
