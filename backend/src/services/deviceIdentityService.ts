import crypto from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { db } from '../config/database';
import { productionKeys } from '../db/schema';

const MAX_SKEW_SECONDS = 300;

function isRequired() {
  return process.env.REQUIRE_DEVICE_PSK === 'true';
}

function normalizeMac(mac: unknown) {
  return typeof mac === 'string' ? mac.trim().toUpperCase() : '';
}

function canonicalPayload({ mac, sn, timestamp, nonce }: { mac: string; sn: string; timestamp: unknown; nonce: string }) {
  return `${mac}\n${sn}\n${timestamp}\n${nonce}`;
}

function hmacHex(payload: string, secret: string) {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

function safeEqualHex(left: string, right: string) {
  if (!/^[0-9a-fA-F]+$/.test(left) || !/^[0-9a-fA-F]+$/.test(right)) {
    return false;
  }

  const leftBuffer = Buffer.from(left, 'hex');
  const rightBuffer = Buffer.from(right, 'hex');
  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function denied(reason: string) {
  return { allowed: false, statusCode: 403, reason };
}

function parseTimestampSeconds(value: unknown) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return null;
  }
  return numeric > 9999999999 ? Math.floor(numeric / 1000) : Math.floor(numeric);
}

function timestampFresh(timestamp: unknown) {
  const seconds = parseTimestampSeconds(timestamp);
  if (!seconds) {
    return false;
  }

  const now = Math.floor(Date.now() / 1000);
  return Math.abs(now - seconds) <= MAX_SKEW_SECONDS;
}

async function verifyBootRequest(input: Record<string, unknown> = {}) {
  if (!isRequired()) {
    return { allowed: true, mode: 'development' };
  }

  const mac = normalizeMac(input.mac);
  const sn = typeof input.sn === 'string' ? input.sn : '';
  const timestamp = input.timestamp;
  const nonce = typeof input.nonce === 'string' ? input.nonce : '';
  const signature = typeof input.signature === 'string' ? input.signature : '';
  if (!mac || !sn || !timestamp || !nonce || !signature) {
    return denied('device_signature_required');
  }

  if (!timestampFresh(timestamp)) {
    return denied('device_timestamp_stale');
  }

  const [key] = await db
    .select()
    .from(productionKeys)
    .where(eq(productionKeys.macAddress, mac))
    .limit(1);

  if (!key || !key.isActive) {
    return denied('device_not_provisioned');
  }
  if (key.sn && key.sn !== sn) {
    return denied('device_serial_mismatch');
  }
  if (key.lastNonce && key.lastNonce === nonce) {
    return denied('device_nonce_replayed');
  }
  if (!key.pskEncrypted) {
    return denied('device_secret_unavailable');
  }

  const expected = hmacHex(canonicalPayload({ mac, sn, timestamp, nonce }), key.pskEncrypted);
  if (!safeEqualHex(expected, signature)) {
    return denied('device_signature_invalid');
  }

  await db
    .update(productionKeys)
    .set({
      lastNonce: nonce,
      lastSeenAt: new Date(),
    })
    .where(eq(productionKeys.macAddress, mac));

  return { allowed: true, mode: 'psk' };
}

export { verifyBootRequest, canonicalPayload, hmacHex };
