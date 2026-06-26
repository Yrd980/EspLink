import { and, eq, isNull } from 'drizzle-orm';
import { db, schema } from '../../db';
import { ApiError } from '../../lib/api-error';
import { issueDeviceCredential } from '../../lib/device-credentials';
import { findOpenProvisioningSession } from '../provisioning/service';

export async function registerDevice(input: {
  hardwareId: string;
  provisioningSessionId: string;
  boardType?: string;
  firmwareVersion?: string;
  displayName?: string;
}) {
  const session = await findOpenProvisioningSession(input.provisioningSessionId);

  if (session.matchedDeviceId) {
    const [matchedDevice] = await db
      .select({ hardwareId: schema.devices.hardwareId })
      .from(schema.devices)
      .where(eq(schema.devices.id, session.matchedDeviceId))
      .limit(1);

    if (matchedDevice?.hardwareId !== input.hardwareId) {
      throw new ApiError(409, 'conflict', 'Provisioning session has already matched another device');
    }
  }

  const now = new Date();

  const device = await db.transaction(async (tx) => {
    const [existingDevice] = await tx
      .select({
        id: schema.devices.id,
        ownerUserId: schema.devices.ownerUserId,
      })
      .from(schema.devices)
      .where(eq(schema.devices.hardwareId, input.hardwareId))
      .limit(1);

    const values = {
      displayName: input.displayName,
      boardType: input.boardType,
      firmwareVersion: input.firmwareVersion,
      isOnline: true,
      lastSeenAt: now,
      updatedAt: now,
    };

    const [savedDevice] = existingDevice
      ? await tx
          .update(schema.devices)
          .set(values)
          .where(eq(schema.devices.id, existingDevice.id))
          .returning({
            id: schema.devices.id,
            hardwareId: schema.devices.hardwareId,
            ownerUserId: schema.devices.ownerUserId,
            boardType: schema.devices.boardType,
            firmwareVersion: schema.devices.firmwareVersion,
          })
      : await tx
          .insert(schema.devices)
          .values({
            hardwareId: input.hardwareId,
            ...values,
          })
          .returning({
            id: schema.devices.id,
            hardwareId: schema.devices.hardwareId,
            ownerUserId: schema.devices.ownerUserId,
            boardType: schema.devices.boardType,
            firmwareVersion: schema.devices.firmwareVersion,
          });

    await tx
      .update(schema.provisioningSessions)
      .set({
        matchedDeviceId: savedDevice.id,
        updatedAt: now,
      })
      .where(
        and(
          eq(schema.provisioningSessions.id, session.id),
          isNull(schema.provisioningSessions.consumedAt),
        ),
      );

    return savedDevice;
  });

  const credential = await issueDeviceCredential(device.id);

  return {
    device,
    credential,
    isBound: Boolean(device.ownerUserId),
  };
}
