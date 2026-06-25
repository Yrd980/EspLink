import { and, eq, lt } from 'drizzle-orm';
import { db } from '../config/database';
import { devices } from '../db/schema';
import { touchDevice } from '../utils/dbTime';

async function markConnected(mac: string) {
  return touchDevice(mac, { is_online: true });
}

async function markHeartbeat(mac: string) {
  return touchDevice(mac, { is_online: true });
}

async function markDisconnected(mac: string) {
  await db.update(devices).set({ isOnline: false, updatedAt: new Date() }).where(eq(devices.macAddress, mac));
}

function normalizeStaleMinutes(staleMinutes: unknown) {
  const minutes = Number(staleMinutes);
  if (!Number.isInteger(minutes) || minutes <= 0) {
    throw new Error('staleMinutes must be a positive integer');
  }
  return minutes;
}

async function expireStale({ staleMinutes = 2 }: { staleMinutes?: number } = {}) {
  const minutes = normalizeStaleMinutes(staleMinutes);
  const staleBefore = new Date(Date.now() - minutes * 60 * 1000);
  const result = await db
    .update(devices)
    .set({ isOnline: false, updatedAt: new Date() })
    .where(and(eq(devices.isOnline, true), lt(devices.lastSeen, staleBefore)))
    .returning({ macAddress: devices.macAddress });
  return result.length;
}

export { markConnected, markHeartbeat, markDisconnected, expireStale };
