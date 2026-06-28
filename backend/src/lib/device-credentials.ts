import { createHash, randomBytes } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { db, schema } from '../db';
import { ApiError } from './api-error';
import type { DevicePrincipal } from './principals';

function getBearerCredential(authorization: string | undefined) {
  const match = authorization?.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    throw new ApiError(401, 'unauthorized', 'Device credential is required');
  }

  return match[1];
}

export function hashDeviceCredential(token: string) {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function createDeviceCredentialToken() {
  return `edc_${randomBytes(32).toString('base64url')}`;
}

export async function issueDeviceCredential(deviceId: string) {
  const token = createDeviceCredentialToken();
  const now = new Date();

  await db
    .update(schema.deviceCredentials)
    .set({ revokedAt: now, updatedAt: now })
    .where(
      and(
        eq(schema.deviceCredentials.deviceId, deviceId),
        isNull(schema.deviceCredentials.revokedAt),
      ),
    );

  const [credential] = await db
    .insert(schema.deviceCredentials)
    .values({
      deviceId,
      tokenHash: hashDeviceCredential(token),
    })
    .returning({
      id: schema.deviceCredentials.id,
    });

  return {
    credentialId: credential.id,
    token,
  };
}

export async function verifyDeviceCredential(authorization: string | undefined): Promise<DevicePrincipal> {
  return verifyDeviceCredentialToken(getBearerCredential(authorization));
}

export async function verifyDeviceCredentialToken(token: string): Promise<DevicePrincipal> {
  const tokenHash = hashDeviceCredential(token);
  const [credential] = await db
    .select({
      id: schema.deviceCredentials.id,
      deviceId: schema.deviceCredentials.deviceId,
      hardwareId: schema.devices.hardwareId,
    })
    .from(schema.deviceCredentials)
    .innerJoin(schema.devices, eq(schema.deviceCredentials.deviceId, schema.devices.id))
    .where(
      and(
        eq(schema.deviceCredentials.tokenHash, tokenHash),
        isNull(schema.deviceCredentials.revokedAt),
      ),
    )
    .limit(1);

  if (!credential) {
    throw new ApiError(401, 'unauthorized', 'Device credential is invalid or revoked');
  }

  await db
    .update(schema.deviceCredentials)
    .set({ lastUsedAt: new Date(), updatedAt: new Date() })
    .where(eq(schema.deviceCredentials.id, credential.id));

  return {
    type: 'device',
    deviceId: credential.deviceId,
    credentialId: credential.id,
    hardwareId: credential.hardwareId,
  };
}
