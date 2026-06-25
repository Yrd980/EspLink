import { eq, sql } from 'drizzle-orm';
import { db } from '../config/database';
import { devices } from '../db/schema';

type TouchDevicePatch = {
  is_online?: unknown;
  board_type?: unknown;
  firmware?: unknown;
};

function toNullableString(value: unknown) {
  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function hasOwnProperty<T extends object>(value: T, key: PropertyKey) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

async function touchDevice(mac: string, data: TouchDevicePatch = {}) {
  const updates: Record<string, unknown> = {
    lastSeen: sql`NOW()`,
  };

  if (hasOwnProperty(data, 'is_online')) {
    updates.isOnline = Boolean(data.is_online);
  }
  if (hasOwnProperty(data, 'board_type')) {
    updates.boardType = toNullableString(data.board_type);
  }
  if (hasOwnProperty(data, 'firmware')) {
    updates.firmware = toNullableString(data.firmware);
  }

  await db.update(devices).set(updates).where(eq(devices.macAddress, mac));
}

export { touchDevice };
