import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '../config/database';
import { firmwareReleases } from '../db/schema';
import { normalizeVersion, compareVersions } from './firmwareVersionPolicy';
import { buildReleaseOtaSummaries } from './otaResultService';
import { isHttpsUrl, isProductionTransportRequired } from './productionConfigValidation';

function serviceError(code: number, message: string) {
  const error = new Error(message) as Error & { code?: number };
  error.code = code;
  return error;
}

function normalizeChannel(channel: unknown) {
  return typeof channel === 'string' && channel.trim() ? channel.trim() : 'stable';
}

function normalizeBoardType(boardType: unknown) {
  return typeof boardType === 'string' ? boardType.trim() : '';
}

function validateRequired(input: Record<string, unknown>) {
  for (const field of ['board_type', 'version', 'artifact_url', 'sha256']) {
    if (!input[field]) {
      throw serviceError(40000, `${field} is required`);
    }
  }
}

function normalizeOptionalBoolean(input: Record<string, unknown>, field: string, defaultValue: boolean) {
  if (input[field] === undefined) return defaultValue;
  if (typeof input[field] !== 'boolean') throw serviceError(40000, `${field} must be boolean`);
  return input[field] as boolean;
}

function normalizeOptionalSizeBytes(sizeBytes: unknown) {
  if (sizeBytes == null) return null;
  const normalized = Number(sizeBytes);
  if (!Number.isInteger(normalized) || normalized < 0 || normalized > 2147483647) {
    throw serviceError(40000, 'invalid size_bytes');
  }
  return normalized;
}

function validateActiveProductionArtifactUrl(artifactUrl: string) {
  if (isProductionTransportRequired() && !isHttpsUrl(artifactUrl)) {
    throw serviceError(40000, 'active production firmware releases require https artifact_url');
  }
}

async function createRelease(input: Record<string, unknown>) {
  validateRequired(input);

  const version = normalizeVersion(String(input.version));
  if (!version) {
    throw serviceError(40000, 'invalid firmware version');
  }

  const boardType = normalizeBoardType(input.board_type);
  const channel = normalizeChannel(input.channel);
  const artifactUrl = String(input.artifact_url).trim();
  const isActive = normalizeOptionalBoolean(input, 'is_active', true);

  if (isActive) {
    validateActiveProductionArtifactUrl(artifactUrl);
  }

  const duplicate = await db
    .select({ id: firmwareReleases.id })
    .from(firmwareReleases)
    .where(and(eq(firmwareReleases.boardType, boardType), eq(firmwareReleases.channel, channel), eq(firmwareReleases.version, version)))
    .limit(1);

  if (duplicate.length) {
    throw serviceError(40900, 'firmware release already exists');
  }

  const [row] = await db
    .insert(firmwareReleases)
    .values({
      boardType,
      version,
      artifactUrl,
      sha256: String(input.sha256).trim(),
      sizeBytes: normalizeOptionalSizeBytes(input.size_bytes),
      channel,
      isActive,
      forceUpdate: normalizeOptionalBoolean(input, 'force_update', false),
      releaseNotes: typeof input.release_notes === 'string' ? input.release_notes : null,
    })
    .returning();
  return row;
}

async function listReleases({ boardType, channel, page = 1, pageSize = 20 }: { boardType?: string; channel?: string; page?: number; pageSize?: number } = {}) {
  const conditions = [] as any[];
  if (boardType) conditions.push(eq(firmwareReleases.boardType, boardType));
  if (channel) conditions.push(eq(firmwareReleases.channel, channel));

  const where = conditions.length ? and(...conditions) : undefined;

  const [list, totalRows] = await Promise.all([
    db.select().from(firmwareReleases).where(where).orderBy(desc(firmwareReleases.createdAt)).limit(pageSize).offset((page - 1) * pageSize),
    db.select({ count: firmwareReleases.id }).from(firmwareReleases).where(where),
  ]);

  const summaries = await buildReleaseOtaSummaries(list.map((release) => release.id));
  return {
    list: list.map((release) => ({
      ...release,
      ota_summary: summaries[release.id] || null,
    })),
    total: totalRows.length,
  };
}

async function setReleaseActive(id: number | string, isActive: boolean) {
  if (isActive && isProductionTransportRequired()) {
    const [release] = await db.select().from(firmwareReleases).where(eq(firmwareReleases.id, Number(id))).limit(1);
    if (release) {
      validateActiveProductionArtifactUrl(release.artifactUrl);
    }
  }

  const [updated] = await db
    .update(firmwareReleases)
    .set({ isActive: Boolean(isActive), updatedAt: new Date() })
    .where(eq(firmwareReleases.id, Number(id)))
    .returning();
  return updated;
}

async function findLatestActiveRelease({ boardType, channel = 'stable' }: { boardType?: string; channel?: string }) {
  const normalizedBoardType = normalizeBoardType(boardType);
  if (!normalizedBoardType) return null;

  const releases = await db
    .select()
    .from(firmwareReleases)
    .where(and(eq(firmwareReleases.boardType, normalizedBoardType), eq(firmwareReleases.channel, normalizeChannel(channel)), eq(firmwareReleases.isActive, true)));

  const validReleases = releases.filter((release) => normalizeVersion(release.version));

  return validReleases.reduce((latest, release) => {
    if (!latest) return release;
    return compareVersions(release.version, latest.version) > 0 ? release : latest;
  }, null as (typeof releases)[number] | null);
}

export { createRelease, listReleases, setReleaseActive, findLatestActiveRelease };

export default { createRelease, listReleases, setReleaseActive, findLatestActiveRelease };
