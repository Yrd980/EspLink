import { and, eq, gt, isNull } from 'drizzle-orm';
import { db, schema } from '../../db';
import { ApiError } from '../../lib/api-error';

export const PROVISIONING_SESSION_TTL_SECONDS = 600;

export function provisioningExpiresAt(now = new Date()) {
  return new Date(now.getTime() + PROVISIONING_SESSION_TTL_SECONDS * 1000);
}

export async function createProvisioningSession(userId: string) {
  const [session] = await db
    .insert(schema.provisioningSessions)
    .values({
      userId,
      expiresAt: provisioningExpiresAt(),
    })
    .returning({
      id: schema.provisioningSessions.id,
      expiresAt: schema.provisioningSessions.expiresAt,
    });

  return session;
}

export async function getBindableProvisioningSession(sessionId: string, userId: string) {
  const now = new Date();
  const [session] = await db
    .select({
      id: schema.provisioningSessions.id,
      userId: schema.provisioningSessions.userId,
      matchedDeviceId: schema.provisioningSessions.matchedDeviceId,
      expiresAt: schema.provisioningSessions.expiresAt,
      consumedAt: schema.provisioningSessions.consumedAt,
    })
    .from(schema.provisioningSessions)
    .where(
      and(
        eq(schema.provisioningSessions.id, sessionId),
        eq(schema.provisioningSessions.userId, userId),
      ),
    )
    .limit(1);

  if (!session) {
    throw new ApiError(404, 'not_found', 'Provisioning session was not found');
  }

  if (session.consumedAt) {
    throw new ApiError(409, 'conflict', 'Provisioning session has already been consumed');
  }

  if (session.expiresAt <= now) {
    throw new ApiError(401, 'provisioning_session_expired', 'Provisioning session has expired');
  }

  if (!session.matchedDeviceId) {
    throw new ApiError(409, 'conflict', 'Provisioning session has not matched a device');
  }

  return session;
}

export async function findOpenProvisioningSession(sessionId: string) {
  const [session] = await db
    .select({
      id: schema.provisioningSessions.id,
      matchedDeviceId: schema.provisioningSessions.matchedDeviceId,
      expiresAt: schema.provisioningSessions.expiresAt,
      consumedAt: schema.provisioningSessions.consumedAt,
    })
    .from(schema.provisioningSessions)
    .where(
      and(
        eq(schema.provisioningSessions.id, sessionId),
        isNull(schema.provisioningSessions.consumedAt),
        gt(schema.provisioningSessions.expiresAt, new Date()),
      ),
    )
    .limit(1);

  if (!session) {
    throw new ApiError(401, 'provisioning_session_expired', 'Provisioning session is invalid or expired');
  }

  return session;
}
