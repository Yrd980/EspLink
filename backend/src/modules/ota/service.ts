import { and, desc, eq, lt, or } from 'drizzle-orm';
import type {
  CreateFirmwareReleaseRequest,
  DeviceOtaResultRequest,
  FirmwareRelease,
  RollbackFirmwareReleaseRequest,
  UpdateFirmwareReleaseStatusRequest,
} from '../../contracts/http';
import { db, schema } from '../../db';
import { env } from '../../env';
import { ApiError } from '../../lib/api-error';
import type { AdminPrincipal } from '../../lib/principals';
import { LocalArtifactStorage } from '../artifact-storage/storage';

const DEFAULT_LIMIT = 20;

type FirmwareReleaseRow = {
  id: string;
  version: string;
  boardType: string;
  releaseChannel: string;
  lifecycleStatus: 'draft' | 'published' | 'disabled' | 'archived';
  artifactUrl: string;
  artifactStorageKey: string;
  checksumSha256: string;
  sizeBytes: number;
  releaseNotes: string | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type ReleaseCursor = {
  createdAt: string;
  id: string;
};

function encodeCursor(cursor: ReleaseCursor) {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

function decodeCursor(cursor: string | undefined) {
  if (!cursor) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as Partial<ReleaseCursor>;

    if (!parsed.createdAt || !parsed.id) {
      throw new Error('Missing cursor fields');
    }

    const createdAt = new Date(parsed.createdAt);

    if (Number.isNaN(createdAt.getTime())) {
      throw new Error('Invalid cursor date');
    }

    return {
      createdAt,
      id: parsed.id,
    };
  } catch {
    throw new ApiError(400, 'validation_failed', 'Invalid cursor');
  }
}

function selectReleaseFields() {
  return {
    id: schema.firmwareReleases.id,
    version: schema.firmwareReleases.version,
    boardType: schema.firmwareReleases.boardType,
    releaseChannel: schema.firmwareReleases.releaseChannel,
    lifecycleStatus: schema.firmwareReleases.lifecycleStatus,
    artifactUrl: schema.firmwareReleases.artifactUrl,
    artifactStorageKey: schema.firmwareReleases.artifactStorageKey,
    checksumSha256: schema.firmwareReleases.checksumSha256,
    sizeBytes: schema.firmwareReleases.sizeBytes,
    releaseNotes: schema.firmwareReleases.releaseNotes,
    publishedAt: schema.firmwareReleases.publishedAt,
    createdAt: schema.firmwareReleases.createdAt,
    updatedAt: schema.firmwareReleases.updatedAt,
  };
}

function serializeRelease(row: FirmwareReleaseRow): FirmwareRelease {
  return {
    id: row.id,
    version: row.version,
    boardType: row.boardType,
    releaseChannel: row.releaseChannel,
    lifecycleStatus: row.lifecycleStatus,
    artifactUrl: row.artifactUrl,
    checksumSha256: row.checksumSha256,
    sizeBytes: row.sizeBytes,
    releaseNotes: row.releaseNotes,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function writeAuditLog(input: {
  principal: AdminPrincipal;
  action: string;
  targetId: string;
  before?: unknown;
  after?: unknown;
  requestId?: string;
}) {
  await db.insert(schema.auditLogs).values({
    actorUserId: input.principal.userId,
    authingSubject: input.principal.authingSubject,
    permission: 'ota:manage',
    action: input.action,
    targetType: 'firmware_release',
    targetId: input.targetId,
    before: input.before,
    after: input.after,
    requestId: input.requestId,
  });
}

export async function listFirmwareReleases(input: { cursor?: string; limit?: number }) {
  const limit = input.limit ?? DEFAULT_LIMIT;
  const decodedCursor = decodeCursor(input.cursor);
  const rows = await db
    .select(selectReleaseFields())
    .from(schema.firmwareReleases)
    .where(
      decodedCursor
        ? or(
            lt(schema.firmwareReleases.createdAt, decodedCursor.createdAt),
            and(
              eq(schema.firmwareReleases.createdAt, decodedCursor.createdAt),
              lt(schema.firmwareReleases.id, decodedCursor.id),
            ),
          )
        : undefined,
    )
    .orderBy(desc(schema.firmwareReleases.createdAt), desc(schema.firmwareReleases.id))
    .limit(limit + 1);

  const pageRows = rows.slice(0, limit);
  const nextRow = rows.length > limit ? pageRows.at(-1) : null;

  return {
    items: pageRows.map(serializeRelease),
    pageInfo: {
      nextCursor: nextRow
        ? encodeCursor({
            createdAt: nextRow.createdAt.toISOString(),
            id: nextRow.id,
          })
        : null,
      hasNextPage: rows.length > limit,
    },
  };
}

export async function listPublishedFirmwareReleases(input: { cursor?: string; limit?: number }) {
  const limit = input.limit ?? DEFAULT_LIMIT;
  const decodedCursor = decodeCursor(input.cursor);
  const rows = await db
    .select(selectReleaseFields())
    .from(schema.firmwareReleases)
    .where(
      and(
        eq(schema.firmwareReleases.lifecycleStatus, 'published'),
        decodedCursor
          ? or(
              lt(schema.firmwareReleases.createdAt, decodedCursor.createdAt),
              and(
                eq(schema.firmwareReleases.createdAt, decodedCursor.createdAt),
                lt(schema.firmwareReleases.id, decodedCursor.id),
              ),
            )
          : undefined,
      ),
    )
    .orderBy(desc(schema.firmwareReleases.createdAt), desc(schema.firmwareReleases.id))
    .limit(limit + 1);

  const pageRows = rows.slice(0, limit);
  const nextRow = rows.length > limit ? pageRows.at(-1) : null;

  return {
    items: pageRows.map(serializeRelease),
    pageInfo: {
      nextCursor: nextRow
        ? encodeCursor({
            createdAt: nextRow.createdAt.toISOString(),
            id: nextRow.id,
          })
        : null,
      hasNextPage: rows.length > limit,
    },
  };
}

async function findReleaseById(id: string) {
  const [release] = await db
    .select(selectReleaseFields())
    .from(schema.firmwareReleases)
    .where(eq(schema.firmwareReleases.id, id))
    .limit(1);

  return release ?? null;
}

export async function getFirmwareRelease(id: string) {
  const release = await findReleaseById(id);

  if (!release) {
    throw new ApiError(404, 'not_found', 'Firmware release was not found');
  }

  return {
    release: serializeRelease(release),
  };
}

export async function createFirmwareRelease(input: {
  body: CreateFirmwareReleaseRequest;
  principal: AdminPrincipal;
  requestId?: string;
}) {
  const now = new Date();
  const [release] = await db
    .insert(schema.firmwareReleases)
    .values({
      version: input.body.version,
      boardType: input.body.boardType.toLowerCase(),
      releaseChannel: input.body.releaseChannel,
      lifecycleStatus: 'draft',
      artifactUrl: input.body.artifactUrl,
      artifactStorageKey: input.body.artifactStorageKey,
      checksumSha256: input.body.checksumSha256,
      sizeBytes: input.body.sizeBytes,
      releaseNotes: input.body.releaseNotes ?? null,
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    })
    .returning(selectReleaseFields());

  await writeAuditLog({
    principal: input.principal,
    action: 'firmware_release.create',
    targetId: release.id,
    after: release,
    requestId: input.requestId,
  });

  return {
    release: serializeRelease(release),
  };
}

export async function publishFirmwareRelease(input: {
  id: string;
  principal: AdminPrincipal;
  requestId?: string;
}) {
  const before = await findReleaseById(input.id);

  if (!before) {
    throw new ApiError(404, 'not_found', 'Firmware release was not found');
  }

  if (before.lifecycleStatus === 'archived') {
    throw new ApiError(409, 'conflict', 'Archived firmware releases cannot be published');
  }

  const now = new Date();
  const release = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(schema.firmwareReleases)
      .set({
        lifecycleStatus: 'published',
        publishedAt: before.publishedAt ?? now,
        updatedAt: now,
      })
      .where(eq(schema.firmwareReleases.id, input.id))
      .returning(selectReleaseFields());

    await tx
      .insert(schema.activeFirmwareChannels)
      .values({
        boardType: updated.boardType,
        releaseChannel: updated.releaseChannel,
        firmwareReleaseId: updated.id,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [schema.activeFirmwareChannels.boardType, schema.activeFirmwareChannels.releaseChannel],
        set: {
          firmwareReleaseId: updated.id,
          updatedAt: now,
        },
      });

    return updated;
  });

  await writeAuditLog({
    principal: input.principal,
    action: 'firmware_release.publish',
    targetId: release.id,
    before,
    after: release,
    requestId: input.requestId,
  });

  return {
    release: serializeRelease(release),
  };
}

export async function updateFirmwareReleaseStatus(input: {
  id: string;
  body: UpdateFirmwareReleaseStatusRequest;
  principal: AdminPrincipal;
  requestId?: string;
}) {
  const before = await findReleaseById(input.id);

  if (!before) {
    throw new ApiError(404, 'not_found', 'Firmware release was not found');
  }

  const now = new Date();
  const release = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(schema.firmwareReleases)
      .set({
        lifecycleStatus: input.body.lifecycleStatus,
        updatedAt: now,
      })
      .where(eq(schema.firmwareReleases.id, input.id))
      .returning(selectReleaseFields());

    await tx
      .delete(schema.activeFirmwareChannels)
      .where(eq(schema.activeFirmwareChannels.firmwareReleaseId, input.id));

    return updated;
  });

  await writeAuditLog({
    principal: input.principal,
    action: `firmware_release.${input.body.lifecycleStatus}`,
    targetId: release.id,
    before,
    after: release,
    requestId: input.requestId,
  });

  return {
    release: serializeRelease(release),
  };
}

export async function rollbackFirmwareRelease(input: {
  body: RollbackFirmwareReleaseRequest;
  principal: AdminPrincipal;
  requestId?: string;
}) {
  const target = await findReleaseById(input.body.targetReleaseId);

  if (!target) {
    throw new ApiError(404, 'not_found', 'Target firmware release was not found');
  }

  if (target.lifecycleStatus !== 'published') {
    throw new ApiError(409, 'conflict', 'Rollback target must be a published firmware release');
  }

  const now = new Date();
  const [before] = await db
    .select({
      id: schema.activeFirmwareChannels.id,
      boardType: schema.activeFirmwareChannels.boardType,
      releaseChannel: schema.activeFirmwareChannels.releaseChannel,
      firmwareReleaseId: schema.activeFirmwareChannels.firmwareReleaseId,
    })
    .from(schema.activeFirmwareChannels)
    .where(
      and(
        eq(schema.activeFirmwareChannels.boardType, target.boardType),
        eq(schema.activeFirmwareChannels.releaseChannel, target.releaseChannel),
      ),
    )
    .limit(1);

  await db
    .insert(schema.activeFirmwareChannels)
    .values({
      boardType: target.boardType,
      releaseChannel: target.releaseChannel,
      firmwareReleaseId: target.id,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [schema.activeFirmwareChannels.boardType, schema.activeFirmwareChannels.releaseChannel],
      set: {
        firmwareReleaseId: target.id,
        updatedAt: now,
      },
    });

  await writeAuditLog({
    principal: input.principal,
    action: 'firmware_release.rollback',
    targetId: target.id,
    before: before ?? null,
    after: {
      boardType: target.boardType,
      releaseChannel: target.releaseChannel,
      firmwareReleaseId: target.id,
    },
    requestId: input.requestId,
  });

  return {
    release: serializeRelease(target),
  };
}

function createArtifactStorage() {
  return new LocalArtifactStorage(env.PUBLIC_BASE_URL ?? `http://127.0.0.1:${env.PORT}`);
}

export async function getCurrentDeviceOtaTask(deviceId: string) {
  const [device] = await db
    .select({
      boardType: schema.devices.boardType,
    })
    .from(schema.devices)
    .where(eq(schema.devices.id, deviceId))
    .limit(1);

  if (!device?.boardType) {
    return { task: null };
  }

  const [release] = await db
    .select({
      id: schema.firmwareReleases.id,
      version: schema.firmwareReleases.version,
      boardType: schema.firmwareReleases.boardType,
      releaseChannel: schema.firmwareReleases.releaseChannel,
      artifactStorageKey: schema.firmwareReleases.artifactStorageKey,
      checksumSha256: schema.firmwareReleases.checksumSha256,
      sizeBytes: schema.firmwareReleases.sizeBytes,
    })
    .from(schema.activeFirmwareChannels)
    .innerJoin(
      schema.firmwareReleases,
      eq(schema.activeFirmwareChannels.firmwareReleaseId, schema.firmwareReleases.id),
    )
    .where(
      and(
        eq(schema.activeFirmwareChannels.boardType, device.boardType.toLowerCase()),
        eq(schema.activeFirmwareChannels.releaseChannel, 'stable'),
        eq(schema.firmwareReleases.lifecycleStatus, 'published'),
      ),
    )
    .limit(1);

  if (!release) {
    return { task: null };
  }

  const artifactStorage = createArtifactStorage();

  return {
    task: {
      firmwareReleaseId: release.id,
      version: release.version,
      boardType: release.boardType,
      releaseChannel: release.releaseChannel,
      artifact: {
        downloadUrl: await artifactStorage.createDownloadUrl(release.artifactStorageKey),
        checksumSha256: release.checksumSha256,
        sizeBytes: release.sizeBytes,
        contentType: 'application/octet-stream',
      },
    },
  };
}

export async function recordDeviceOtaResult(input: {
  deviceId: string;
  body: DeviceOtaResultRequest;
  requestId?: string;
}) {
  const now = new Date();

  if (input.body.status === 'success' && input.body.targetVersion) {
    await db
      .update(schema.devices)
      .set({
        firmwareVersion: input.body.targetVersion,
        lastSeenAt: now,
        updatedAt: now,
      })
      .where(eq(schema.devices.id, input.deviceId));
  } else {
    await db
      .update(schema.devices)
      .set({
        lastSeenAt: now,
        updatedAt: now,
      })
      .where(eq(schema.devices.id, input.deviceId));
  }

  await db.insert(schema.auditLogs).values({
    action: `firmware_ota.${input.body.status}`,
    targetType: 'firmware_release',
    targetId: input.body.firmwareReleaseId ?? null,
    after: {
      deviceId: input.deviceId,
      firmwareReleaseId: input.body.firmwareReleaseId ?? null,
      fromVersion: input.body.fromVersion ?? null,
      targetVersion: input.body.targetVersion ?? null,
      boardType: input.body.boardType ?? null,
      status: input.body.status,
      bytesWritten: input.body.bytesWritten ?? null,
      errorCode: input.body.errorCode ?? null,
      errorMessage: input.body.errorMessage ?? null,
    },
    requestId: input.requestId,
  });

  return { accepted: true as const };
}
