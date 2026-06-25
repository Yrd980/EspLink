import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../config/database';
import { firmwareOtaAttempts } from '../db/schema';

const ACTIVE_STATUSES = ['started', 'downloaded', 'verified'];
const TERMINAL_STATUSES = ['success', 'download_failed', 'sha_mismatch', 'write_failed', 'aborted'];
const VALID_STATUSES = new Set([...ACTIVE_STATUSES, ...TERMINAL_STATUSES]);
const FAILURE_STATUSES = new Set(TERMINAL_STATUSES.filter((status) => status !== 'success'));

function serviceError(code: number, message: string) {
  const error = new Error(message) as Error & { code?: number };
  error.code = code;
  return error;
}

function normalizeMac(mac: unknown) {
  if (typeof mac !== 'string') return '';
  return mac.trim().replace(/-/g, ':').toUpperCase();
}

function requiredString(value: unknown, field: string) {
  if (typeof value !== 'string' || !value.trim()) {
    throw serviceError(40000, `${field} is required`);
  }
  return value.trim();
}

function normalizeNullableString(value: unknown) {
  if (value == null) return null;
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function normalizeNullableInt(value: unknown, field: string) {
  if (value == null) return null;
  const normalized = Number(value);
  if (!Number.isInteger(normalized) || normalized < 0 || normalized > 2147483647) {
    throw serviceError(40000, `invalid ${field}`);
  }
  return normalized;
}

function normalizeReleaseId(value: unknown) {
  const normalized = normalizeNullableInt(value, 'release_id');
  return normalized && normalized > 0 ? normalized : null;
}

function normalizeStatus(status: unknown) {
  const normalized = requiredString(status, 'status');
  if (!VALID_STATUSES.has(normalized)) {
    throw serviceError(40000, 'invalid OTA status');
  }
  return normalized;
}

function isTerminalStatus(status: string) {
  return TERMINAL_STATUSES.includes(status);
}

async function recordOtaResult(input: Record<string, unknown> = {}) {
  const mac = normalizeMac(input.mac);
  if (!mac) throw serviceError(40000, 'mac is required');

  const boardType = requiredString(input.board_type, 'board_type');
  const targetVersion = requiredString(input.target_version, 'target_version');
  const status = normalizeStatus(input.status);
  const releaseId = normalizeReleaseId(input.release_id);
  const data = {
    status,
    errorCode: normalizeNullableString(input.error_code),
    errorMessage: normalizeNullableString(input.error_message),
    bytesWritten: normalizeNullableInt(input.bytes_written, 'bytes_written'),
  };

  if (isTerminalStatus(status)) {
    const [attempt] = await db
      .select()
      .from(firmwareOtaAttempts)
      .where(
        and(
          eq(firmwareOtaAttempts.macAddress, mac),
          eq(firmwareOtaAttempts.boardType, boardType),
          eq(firmwareOtaAttempts.targetVersion, targetVersion),
          inArray(firmwareOtaAttempts.status, ACTIVE_STATUSES)
        )
      )
      .orderBy(desc(firmwareOtaAttempts.startedAt))
      .limit(1);

    if (attempt) {
      const [updated] = await db
        .update(firmwareOtaAttempts)
        .set({
          ...data,
          finishedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(firmwareOtaAttempts.id, attempt.id))
        .returning();
      return updated;
    }
  }

  const [row] = await db
    .insert(firmwareOtaAttempts)
    .values({
      macAddress: mac,
      boardType,
      fromVersion: normalizeNullableString(input.from_version),
      targetVersion,
      releaseId,
      ...data,
      startedAt: new Date(),
      finishedAt: isTerminalStatus(status) ? new Date() : null,
      updatedAt: new Date(),
    })
    .returning();
  return row;
}

function emptySummary() {
  return {
    total: 0,
    success: 0,
    failed: 0,
    in_progress: 0,
    last_failure: null as null | {
      status: string;
      error_code: string | null;
      error_message: string | null;
      finished_at: Date | null;
    },
  };
}

async function buildReleaseOtaSummaries(releaseIds: number[] = []) {
  const ids = [...new Set(releaseIds.map(Number).filter((id) => Number.isInteger(id) && id > 0))];
  if (ids.length === 0) return {};

  const summaries = Object.fromEntries(ids.map((id) => [id, emptySummary()]));
  const groups = await db
    .select({
      releaseId: firmwareOtaAttempts.releaseId,
      status: firmwareOtaAttempts.status,
      count: sql<number>`count(*)`.mapWith(Number),
    })
    .from(firmwareOtaAttempts)
    .where(inArray(firmwareOtaAttempts.releaseId, ids))
    .groupBy(firmwareOtaAttempts.releaseId, firmwareOtaAttempts.status);

  for (const group of groups) {
    const summary = summaries[group.releaseId];
    if (!summary) continue;

    const count = Number(group.count) || 0;
    summary.total += count;
    if (group.status === 'success') summary.success += count;
    else if (FAILURE_STATUSES.has(group.status)) summary.failed += count;
    else summary.in_progress += count;
  }

  await Promise.all(
    ids.map(async (releaseId) => {
      const [latestFailure] = await db
        .select()
        .from(firmwareOtaAttempts)
        .where(and(eq(firmwareOtaAttempts.releaseId, releaseId), inArray(firmwareOtaAttempts.status, [...FAILURE_STATUSES])))
        .orderBy(desc(firmwareOtaAttempts.finishedAt), desc(firmwareOtaAttempts.startedAt))
        .limit(1);

      if (latestFailure) {
        summaries[releaseId].last_failure = {
          status: latestFailure.status,
          error_code: latestFailure.errorCode,
          error_message: latestFailure.errorMessage,
          finished_at: latestFailure.finishedAt,
        };
      }
    })
  );

  return summaries;
}

export { ACTIVE_STATUSES, TERMINAL_STATUSES, VALID_STATUSES, recordOtaResult, buildReleaseOtaSummaries };
