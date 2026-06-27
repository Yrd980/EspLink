import { and, desc, eq, inArray, lt, or } from 'drizzle-orm';
import type {
  CaseDeployment,
  DeviceCaseDeploymentStatusRequest,
} from '../../contracts/http';
import { db, schema } from '../../db';
import { env } from '../../env';
import { ApiError } from '../../lib/api-error';
import { LocalArtifactStorage } from '../artifact-storage/storage';
import { assertCaseDeploymentAllowed } from '../cases/compatibility';

const NON_TERMINAL_STATUSES = ['queued', 'sent_to_device', 'downloading', 'applying'] as const;
const DEVICE_TASK_STATUSES = ['queued', 'sent_to_device'] as const;
const DEFAULT_LIMIT = 20;

type DeploymentRow = {
  id: string;
  userId: string;
  deviceId: string;
  caseVersionId: string;
  status: 'queued' | 'sent_to_device' | 'downloading' | 'applying' | 'succeeded' | 'failed';
  failureReason: string | null;
  deviceErrorCode: string | null;
  deviceErrorMessage: string | null;
  queuedAt: Date;
  finishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type DeploymentCursor = {
  createdAt: string;
  id: string;
};

function encodeCursor(cursor: DeploymentCursor) {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

function decodeCursor(cursor: string | undefined) {
  if (!cursor) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as Partial<DeploymentCursor>;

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

function serializeDeployment(row: DeploymentRow): CaseDeployment {
  return {
    id: row.id,
    deviceId: row.deviceId,
    caseVersionId: row.caseVersionId,
    status: row.status,
    failureReason: row.failureReason as CaseDeployment['failureReason'],
    deviceErrorCode: row.deviceErrorCode,
    deviceErrorMessage: row.deviceErrorMessage,
    queuedAt: row.queuedAt.toISOString(),
    finishedAt: row.finishedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function selectDeploymentFields() {
  return {
    id: schema.caseDeployments.id,
    userId: schema.caseDeployments.userId,
    deviceId: schema.caseDeployments.deviceId,
    caseVersionId: schema.caseDeployments.caseVersionId,
    status: schema.caseDeployments.status,
    failureReason: schema.caseDeployments.failureReason,
    deviceErrorCode: schema.caseDeployments.deviceErrorCode,
    deviceErrorMessage: schema.caseDeployments.deviceErrorMessage,
    queuedAt: schema.caseDeployments.queuedAt,
    finishedAt: schema.caseDeployments.finishedAt,
    createdAt: schema.caseDeployments.createdAt,
    updatedAt: schema.caseDeployments.updatedAt,
  };
}

export async function applyCaseDeploymentTimeouts() {
  const now = new Date();
  const queuedDeadline = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const progressDeadline = new Date(now.getTime() - 15 * 60 * 1000);

  await db
    .update(schema.caseDeployments)
    .set({
      status: 'failed',
      deviceErrorCode: 'timeout',
      deviceErrorMessage: 'Deployment timed out before the device claimed it',
      lastDeviceState: 'queued',
      finishedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(schema.caseDeployments.status, 'queued'),
        lt(schema.caseDeployments.queuedAt, queuedDeadline),
      ),
    );

  await db
    .update(schema.caseDeployments)
    .set({
      status: 'failed',
      deviceErrorCode: 'timeout',
      deviceErrorMessage: 'Deployment timed out while the device was applying it',
      finishedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        inArray(schema.caseDeployments.status, ['sent_to_device', 'downloading', 'applying']),
        lt(schema.caseDeployments.updatedAt, progressDeadline),
      ),
    );
}

export async function createCaseDeployment(input: {
  userId: string;
  deviceId: string;
  caseSlug: string;
}) {
  await applyCaseDeploymentTimeouts();

  const compatibility = await assertCaseDeploymentAllowed({
    userId: input.userId,
    deviceId: input.deviceId,
    slug: input.caseSlug,
  });

  if (!compatibility.allowed) {
    throw new ApiError(409, 'compatibility_failed', 'Case is not compatible with this device', {
      reason: compatibility.compatibility.reason,
      ...(compatibility.compatibility.details ? compatibility.compatibility.details : {}),
    });
  }

  const [existing] = await db
    .select({ id: schema.caseDeployments.id })
    .from(schema.caseDeployments)
    .where(
      and(
        eq(schema.caseDeployments.deviceId, input.deviceId),
        inArray(schema.caseDeployments.status, [...NON_TERMINAL_STATUSES]),
      ),
    )
    .limit(1);

  if (existing) {
    throw new ApiError(409, 'deployment_in_progress', 'Device already has a non-terminal deployment', {
      deploymentId: existing.id,
    });
  }

  const now = new Date();
  const [deployment] = await db
    .insert(schema.caseDeployments)
    .values({
      userId: input.userId,
      deviceId: input.deviceId,
      caseVersionId: compatibility.caseVersion.id,
      status: 'queued',
      queuedAt: now,
      createdAt: now,
      updatedAt: now,
    })
    .returning(selectDeploymentFields());

  return {
    deployment: serializeDeployment(deployment),
  };
}

export async function listCaseDeployments(input: {
  userId: string;
  cursor?: string;
  limit?: number;
}) {
  await applyCaseDeploymentTimeouts();

  const limit = input.limit ?? DEFAULT_LIMIT;
  const decodedCursor = decodeCursor(input.cursor);
  const rows = await db
    .select(selectDeploymentFields())
    .from(schema.caseDeployments)
    .where(
      and(
        eq(schema.caseDeployments.userId, input.userId),
        decodedCursor
          ? or(
              lt(schema.caseDeployments.createdAt, decodedCursor.createdAt),
              and(
                eq(schema.caseDeployments.createdAt, decodedCursor.createdAt),
                lt(schema.caseDeployments.id, decodedCursor.id),
              ),
            )
          : undefined,
      ),
    )
    .orderBy(desc(schema.caseDeployments.createdAt), desc(schema.caseDeployments.id))
    .limit(limit + 1);

  const pageRows = rows.slice(0, limit);
  const nextRow = rows.length > limit ? pageRows.at(-1) : null;

  return {
    items: pageRows.map(serializeDeployment),
    pageInfo: {
      nextCursor:
        nextRow
          ? encodeCursor({
              createdAt: nextRow.createdAt.toISOString(),
              id: nextRow.id,
            })
          : null,
      hasNextPage: rows.length > limit,
    },
  };
}

export async function listAdminCaseDeployments(input: {
  cursor?: string;
  limit?: number;
}) {
  await applyCaseDeploymentTimeouts();

  const limit = input.limit ?? DEFAULT_LIMIT;
  const decodedCursor = decodeCursor(input.cursor);
  const rows = await db
    .select(selectDeploymentFields())
    .from(schema.caseDeployments)
    .where(
      decodedCursor
        ? or(
            lt(schema.caseDeployments.createdAt, decodedCursor.createdAt),
            and(
              eq(schema.caseDeployments.createdAt, decodedCursor.createdAt),
              lt(schema.caseDeployments.id, decodedCursor.id),
            ),
          )
        : undefined,
    )
    .orderBy(desc(schema.caseDeployments.createdAt), desc(schema.caseDeployments.id))
    .limit(limit + 1);

  const pageRows = rows.slice(0, limit);
  const nextRow = rows.length > limit ? pageRows.at(-1) : null;

  return {
    items: pageRows.map(serializeDeployment),
    pageInfo: {
      nextCursor:
        nextRow
          ? encodeCursor({
              createdAt: nextRow.createdAt.toISOString(),
              id: nextRow.id,
            })
          : null,
      hasNextPage: rows.length > limit,
    },
  };
}

function createArtifactStorage() {
  return new LocalArtifactStorage(env.PUBLIC_BASE_URL ?? `http://127.0.0.1:${env.PORT}`);
}

export async function getCurrentDeviceCaseDeploymentTask(deviceId: string) {
  await applyCaseDeploymentTimeouts();

  const [task] = await db
    .select({
      deploymentId: schema.caseDeployments.id,
      caseVersionId: schema.caseDeployments.caseVersionId,
      status: schema.caseDeployments.status,
      artifactStorageKey: schema.caseVersions.artifactStorageKey,
      checksumSha256: schema.caseVersions.checksumSha256,
      sizeBytes: schema.caseVersions.sizeBytes,
      contentType: schema.caseVersions.contentType,
    })
    .from(schema.caseDeployments)
    .innerJoin(schema.caseVersions, eq(schema.caseDeployments.caseVersionId, schema.caseVersions.id))
    .where(
      and(
        eq(schema.caseDeployments.deviceId, deviceId),
        inArray(schema.caseDeployments.status, [...DEVICE_TASK_STATUSES]),
      ),
    )
    .orderBy(desc(schema.caseDeployments.createdAt))
    .limit(1);

  if (!task) {
    return { task: null };
  }

  if (task.status === 'queued') {
    await db
      .update(schema.caseDeployments)
      .set({
        status: 'sent_to_device',
        lastDeviceState: 'sent_to_device',
        lastDeviceReportedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(schema.caseDeployments.id, task.deploymentId));
  }

  const artifactStorage = createArtifactStorage();

  return {
    task: {
      deploymentId: task.deploymentId,
      caseVersionId: task.caseVersionId,
      artifact: {
        downloadUrl: await artifactStorage.createDownloadUrl(task.artifactStorageKey),
        checksumSha256: task.checksumSha256,
        sizeBytes: task.sizeBytes,
        contentType: task.contentType,
      },
    },
  };
}

export async function updateDeviceCaseDeploymentStatus(input: {
  deviceId: string;
  deploymentId: string;
  status: DeviceCaseDeploymentStatusRequest['status'];
  errorCode?: string;
  errorMessage?: string;
}) {
  await applyCaseDeploymentTimeouts();

  const now = new Date();
  const [deployment] = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: schema.caseDeployments.id,
        deviceId: schema.caseDeployments.deviceId,
        caseVersionId: schema.caseDeployments.caseVersionId,
      })
      .from(schema.caseDeployments)
      .where(
        and(
          eq(schema.caseDeployments.id, input.deploymentId),
          eq(schema.caseDeployments.deviceId, input.deviceId),
        ),
      )
      .limit(1);

    if (!existing) {
      throw new ApiError(404, 'not_found', 'Case deployment was not found');
    }

    const [updated] = await tx
      .update(schema.caseDeployments)
      .set({
        status: input.status,
        deviceErrorCode: input.status === 'failed' ? input.errorCode ?? null : null,
        deviceErrorMessage: input.status === 'failed' ? input.errorMessage ?? null : null,
        lastDeviceState: input.status,
        lastDeviceReportedAt: now,
        finishedAt: ['succeeded', 'failed'].includes(input.status) ? now : null,
        updatedAt: now,
      })
      .where(
        and(
          eq(schema.caseDeployments.id, input.deploymentId),
          eq(schema.caseDeployments.deviceId, input.deviceId),
        ),
      )
      .returning(selectDeploymentFields());

    if (input.status === 'succeeded') {
      await tx
        .update(schema.devices)
        .set({
          activeCaseVersionId: existing.caseVersionId,
          updatedAt: now,
        })
        .where(eq(schema.devices.id, input.deviceId));
    }

    return [updated];
  });

  return {
    deployment: serializeDeployment(deployment),
  };
}
