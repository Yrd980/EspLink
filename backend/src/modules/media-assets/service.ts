import { and, desc, eq, lt, or } from 'drizzle-orm';
import type {
  AdminMediaAsset,
  CreateLocalMediaAssetRequest,
  CreateMediaAssetRequest,
} from '../../contracts/http';
import { db, schema } from '../../db';
import { env } from '../../env';
import { ApiError } from '../../lib/api-error';
import type { AdminPrincipal } from '../../lib/principals';
import { LocalArtifactStorage } from '../artifact-storage/storage';

const DEFAULT_LIMIT = 20;

type MediaAssetRow = {
  id: string;
  storageKey: string;
  url: string;
  contentType: string;
  sizeBytes: number | null;
  checksumSha256: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type MediaAssetCursor = {
  createdAt: string;
  id: string;
};

function encodeCursor(cursor: MediaAssetCursor) {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

function decodeCursor(cursor: string | undefined) {
  if (!cursor) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as Partial<MediaAssetCursor>;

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

function selectMediaAssetFields() {
  return {
    id: schema.mediaAssets.id,
    storageKey: schema.mediaAssets.storageKey,
    url: schema.mediaAssets.url,
    contentType: schema.mediaAssets.contentType,
    sizeBytes: schema.mediaAssets.sizeBytes,
    checksumSha256: schema.mediaAssets.checksumSha256,
    createdAt: schema.mediaAssets.createdAt,
    updatedAt: schema.mediaAssets.updatedAt,
  };
}

function serializeMediaAsset(row: MediaAssetRow): AdminMediaAsset {
  return {
    id: row.id,
    storageKey: row.storageKey,
    url: row.url,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    checksumSha256: row.checksumSha256,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function writeAuditLog(input: {
  principal: AdminPrincipal;
  action: string;
  targetId: string;
  after?: unknown;
  requestId?: string;
}) {
  await db.insert(schema.auditLogs).values({
    actorUserId: input.principal.userId,
    authingSubject: input.principal.authingSubject,
    permission: 'cases:manage',
    action: input.action,
    targetType: 'media_asset',
    targetId: input.targetId,
    after: input.after,
    requestId: input.requestId,
  });
}

export async function listAdminMediaAssets(input: { cursor?: string; limit?: number }) {
  const limit = input.limit ?? DEFAULT_LIMIT;
  const decodedCursor = decodeCursor(input.cursor);
  const rows = await db
    .select(selectMediaAssetFields())
    .from(schema.mediaAssets)
    .where(
      decodedCursor
        ? or(
            lt(schema.mediaAssets.createdAt, decodedCursor.createdAt),
            and(
              eq(schema.mediaAssets.createdAt, decodedCursor.createdAt),
              lt(schema.mediaAssets.id, decodedCursor.id),
            ),
          )
        : undefined,
    )
    .orderBy(desc(schema.mediaAssets.createdAt), desc(schema.mediaAssets.id))
    .limit(limit + 1);

  const pageRows = rows.slice(0, limit);
  const nextRow = rows.length > limit ? pageRows.at(-1) : null;

  return {
    items: pageRows.map(serializeMediaAsset),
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

export async function createAdminMediaAsset(input: {
  body: CreateMediaAssetRequest;
  principal: AdminPrincipal;
  requestId?: string;
}) {
  const now = new Date();
  const [row] = await db
    .insert(schema.mediaAssets)
    .values({
      storageKey: input.body.storageKey,
      url: input.body.url,
      contentType: input.body.contentType,
      sizeBytes: input.body.sizeBytes ?? null,
      checksumSha256: input.body.checksumSha256 ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .returning(selectMediaAssetFields());

  const asset = serializeMediaAsset(row);

  await writeAuditLog({
    principal: input.principal,
    action: 'media_asset.create',
    targetId: row.id,
    after: asset,
    requestId: input.requestId,
  });

  return {
    asset,
  };
}

export async function createLocalAdminMediaAsset(input: {
  body: CreateLocalMediaAssetRequest;
  principal: AdminPrincipal;
  requestId?: string;
}) {
  const storage = new LocalArtifactStorage(env.PUBLIC_BASE_URL ?? `http://127.0.0.1:${env.PORT}`);

  return createAdminMediaAsset({
    body: {
      storageKey: input.body.storageKey,
      url: await storage.createDownloadUrl(input.body.storageKey),
      contentType: input.body.contentType,
      sizeBytes: input.body.sizeBytes,
      checksumSha256: input.body.checksumSha256,
    },
    principal: input.principal,
    requestId: input.requestId,
  });
}
