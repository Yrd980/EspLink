import { and, desc, eq, inArray, isNotNull, lt, or } from 'drizzle-orm';
import type {
  AdminCase,
  AdminCaseVersion,
  CaseCompatibilitySummary,
  CreateCaseRequest,
  CreateCaseVersionRequest,
  PublicMediaAsset,
  PublicCaseDetail,
  PublicCaseSummary,
  UpdateCaseRequest,
  UpdateCaseImagesRequest,
} from '../../contracts/http';
import { db, schema } from '../../db';
import { ApiError } from '../../lib/api-error';
import type { AdminPrincipal } from '../../lib/principals';

const DEFAULT_LIMIT = 20;

export type CaseRow = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  description: string | null;
  lifecycleStatus?: 'draft' | 'published' | 'disabled' | 'archived';
  publishedAt: Date | null;
  createdAt?: Date;
  updatedAt: Date;
};

export type CaseVersionRow = {
  id: string;
  caseId: string;
  version: string;
  artifactUrl: string;
  artifactStorageKey: string;
  checksumSha256: string;
  sizeBytes?: number;
  contentType?: string;
  supportedBoardTypes: unknown;
  requiredCapabilities: unknown;
  minimumFirmwareVersion: string | null;
  recommendedFirmwareVersion: string | null;
  publishedAt: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
};

type PublicCaseCursor = {
  publishedAt: string;
  id: string;
};

type AdminCaseCursor = {
  updatedAt: string;
  id: string;
};

type CaseImageRow = {
  caseId: string;
  id: string;
  url: string;
  contentType: string;
  sizeBytes: number | null;
  checksumSha256: string | null;
  sortOrder: number;
};

function encodeCursor(cursor: PublicCaseCursor) {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

function decodeCursor(cursor: string | undefined) {
  if (!cursor) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as Partial<PublicCaseCursor>;

    if (!parsed.publishedAt || !parsed.id) {
      throw new Error('Missing cursor fields');
    }

    const publishedAt = new Date(parsed.publishedAt);

    if (Number.isNaN(publishedAt.getTime())) {
      throw new Error('Invalid cursor date');
    }

    return {
      publishedAt,
      id: parsed.id,
    };
  } catch {
    throw new ApiError(400, 'validation_failed', 'Invalid cursor');
  }
}

function encodeAdminCaseCursor(cursor: AdminCaseCursor) {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

function decodeAdminCaseCursor(cursor: string | undefined) {
  if (!cursor) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as Partial<AdminCaseCursor>;

    if (!parsed.updatedAt || !parsed.id) {
      throw new Error('Missing cursor fields');
    }

    const updatedAt = new Date(parsed.updatedAt);

    if (Number.isNaN(updatedAt.getTime())) {
      throw new Error('Invalid cursor date');
    }

    return {
      updatedAt,
      id: parsed.id,
    };
  } catch {
    throw new ApiError(400, 'validation_failed', 'Invalid cursor');
  }
}

function readStringArray(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function serializeCompatibilitySummary(
  version: CaseVersionRow | null,
): CaseCompatibilitySummary | null {
  if (!version) {
    return null;
  }

  return {
    supportedBoardTypes: readStringArray(version.supportedBoardTypes),
    requiredCapabilities: readStringArray(version.requiredCapabilities),
    minimumFirmwareVersion: version.minimumFirmwareVersion,
  };
}

function serializePublicCaseSummary(
  row: CaseRow,
  version: CaseVersionRow | null,
  images: PublicMediaAsset[] = [],
): PublicCaseSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    images,
    currentVersion: version?.version ?? null,
    compatibilitySummary: serializeCompatibilitySummary(version),
    recommendedFirmwareVersion: version?.recommendedFirmwareVersion ?? null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializePublicCaseDetail(
  row: CaseRow,
  version: CaseVersionRow | null,
  images: PublicMediaAsset[] = [],
): PublicCaseDetail {
  return {
    ...serializePublicCaseSummary(row, version, images),
    description: row.description,
  };
}

function serializeAdminCaseVersion(row: CaseVersionRow): AdminCaseVersion {
  return {
    id: row.id,
    caseId: row.caseId,
    version: row.version,
    artifactUrl: row.artifactUrl,
    artifactStorageKey: row.artifactStorageKey,
    checksumSha256: row.checksumSha256,
    sizeBytes: row.sizeBytes ?? 0,
    contentType: row.contentType ?? 'application/octet-stream',
    supportedBoardTypes: readStringArray(row.supportedBoardTypes),
    requiredCapabilities: readStringArray(row.requiredCapabilities),
    minimumFirmwareVersion: row.minimumFirmwareVersion,
    recommendedFirmwareVersion: row.recommendedFirmwareVersion,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    createdAt: (row.createdAt ?? new Date(0)).toISOString(),
    updatedAt: (row.updatedAt ?? new Date(0)).toISOString(),
  };
}

function serializeAdminCase(
  row: Required<Pick<CaseRow, 'id' | 'slug' | 'title' | 'summary' | 'description' | 'publishedAt' | 'updatedAt'>> & {
    lifecycleStatus: 'draft' | 'published' | 'disabled' | 'archived';
    createdAt: Date;
  },
  version: CaseVersionRow | null,
  images: PublicMediaAsset[] = [],
): AdminCase {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    description: row.description,
    images,
    lifecycleStatus: row.lifecycleStatus,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    currentVersion: version ? serializeAdminCaseVersion(version) : null,
  };
}

function serializeCaseImage(row: CaseImageRow): PublicMediaAsset {
  return {
    id: row.id,
    url: row.url,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    checksumSha256: row.checksumSha256,
  };
}

function selectAdminCaseFields() {
  return {
    id: schema.cases.id,
    slug: schema.cases.slug,
    title: schema.cases.title,
    summary: schema.cases.summary,
    description: schema.cases.description,
    lifecycleStatus: schema.cases.lifecycleStatus,
    publishedAt: schema.cases.publishedAt,
    createdAt: schema.cases.createdAt,
    updatedAt: schema.cases.updatedAt,
  };
}

function selectCaseVersionFields() {
  return {
    id: schema.caseVersions.id,
    caseId: schema.caseVersions.caseId,
    version: schema.caseVersions.version,
    artifactUrl: schema.caseVersions.artifactUrl,
    artifactStorageKey: schema.caseVersions.artifactStorageKey,
    checksumSha256: schema.caseVersions.checksumSha256,
    sizeBytes: schema.caseVersions.sizeBytes,
    contentType: schema.caseVersions.contentType,
    supportedBoardTypes: schema.caseVersions.supportedBoardTypes,
    requiredCapabilities: schema.caseVersions.requiredCapabilities,
    minimumFirmwareVersion: schema.caseVersions.minimumFirmwareVersion,
    recommendedFirmwareVersion: schema.caseVersions.recommendedFirmwareVersion,
    publishedAt: schema.caseVersions.publishedAt,
    createdAt: schema.caseVersions.createdAt,
    updatedAt: schema.caseVersions.updatedAt,
  };
}

async function writeCaseAuditLog(input: {
  principal: AdminPrincipal;
  action: string;
  targetType: string;
  targetId: string;
  before?: unknown;
  after?: unknown;
  requestId?: string;
}) {
  await db.insert(schema.auditLogs).values({
    actorUserId: input.principal.userId,
    authingSubject: input.principal.authingSubject,
    permission: 'cases:manage',
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId,
    before: input.before,
    after: input.after,
    requestId: input.requestId,
  });
}

async function findCurrentPublishedVersions(caseIds: string[]) {
  if (caseIds.length === 0) {
    return new Map<string, CaseVersionRow>();
  }

  const versions = await db
    .select({
      caseId: schema.caseVersions.caseId,
      id: schema.caseVersions.id,
      version: schema.caseVersions.version,
      artifactUrl: schema.caseVersions.artifactUrl,
      artifactStorageKey: schema.caseVersions.artifactStorageKey,
      checksumSha256: schema.caseVersions.checksumSha256,
      sizeBytes: schema.caseVersions.sizeBytes,
      contentType: schema.caseVersions.contentType,
      supportedBoardTypes: schema.caseVersions.supportedBoardTypes,
      requiredCapabilities: schema.caseVersions.requiredCapabilities,
      minimumFirmwareVersion: schema.caseVersions.minimumFirmwareVersion,
      recommendedFirmwareVersion: schema.caseVersions.recommendedFirmwareVersion,
      publishedAt: schema.caseVersions.publishedAt,
      createdAt: schema.caseVersions.createdAt,
      updatedAt: schema.caseVersions.updatedAt,
    })
    .from(schema.caseVersions)
    .where(and(inArray(schema.caseVersions.caseId, caseIds), isNotNull(schema.caseVersions.publishedAt)));

  const currentByCaseId = new Map<string, CaseVersionRow>();

  for (const version of versions.filter((item) => item.publishedAt !== null)) {
    const current = currentByCaseId.get(version.caseId);

    if (!current || (current.publishedAt && version.publishedAt! > current.publishedAt)) {
      currentByCaseId.set(version.caseId, version);
    }
  }

  return currentByCaseId;
}

async function findCaseImages(caseIds: string[]) {
  if (caseIds.length === 0) {
    return new Map<string, PublicMediaAsset[]>();
  }

  const rows = await db
    .select({
      caseId: schema.caseMediaAssets.caseId,
      id: schema.mediaAssets.id,
      url: schema.mediaAssets.url,
      contentType: schema.mediaAssets.contentType,
      sizeBytes: schema.mediaAssets.sizeBytes,
      checksumSha256: schema.mediaAssets.checksumSha256,
      sortOrder: schema.caseMediaAssets.sortOrder,
    })
    .from(schema.caseMediaAssets)
    .innerJoin(schema.mediaAssets, eq(schema.caseMediaAssets.mediaAssetId, schema.mediaAssets.id))
    .where(inArray(schema.caseMediaAssets.caseId, caseIds))
    .orderBy(schema.caseMediaAssets.sortOrder, schema.caseMediaAssets.createdAt);

  const imagesByCaseId = new Map<string, PublicMediaAsset[]>();

  for (const row of rows) {
    const images = imagesByCaseId.get(row.caseId) ?? [];
    images.push(serializeCaseImage(row));
    imagesByCaseId.set(row.caseId, images);
  }

  return imagesByCaseId;
}

async function getAdminCaseBySlug(slug: string) {
  const [row] = await db
    .select(selectAdminCaseFields())
    .from(schema.cases)
    .where(eq(schema.cases.slug, slug))
    .limit(1);

  return row ?? null;
}

export async function listAdminCases(input: { cursor?: string; limit?: number }) {
  const limit = input.limit ?? DEFAULT_LIMIT;
  const decodedCursor = decodeAdminCaseCursor(input.cursor);
  const rows = await db
    .select(selectAdminCaseFields())
    .from(schema.cases)
    .where(
      decodedCursor
        ? or(
            lt(schema.cases.updatedAt, decodedCursor.updatedAt),
            and(
              eq(schema.cases.updatedAt, decodedCursor.updatedAt),
              lt(schema.cases.id, decodedCursor.id),
            ),
          )
        : undefined,
    )
    .orderBy(desc(schema.cases.updatedAt), desc(schema.cases.id))
    .limit(limit + 1);

  const pageRows = rows.slice(0, limit);
  const caseIds = pageRows.map((row) => row.id);
  const [versionsByCaseId, imagesByCaseId] = await Promise.all([
    findCurrentPublishedVersions(caseIds),
    findCaseImages(caseIds),
  ]);
  const nextRow = rows.length > limit ? pageRows.at(-1) : null;

  return {
    items: pageRows.map((row) =>
      serializeAdminCase(
        row,
        versionsByCaseId.get(row.id) ?? null,
        imagesByCaseId.get(row.id) ?? [],
      ),
    ),
    pageInfo: {
      nextCursor: nextRow
        ? encodeAdminCaseCursor({
            updatedAt: nextRow.updatedAt.toISOString(),
            id: nextRow.id,
          })
        : null,
      hasNextPage: rows.length > limit,
    },
  };
}

export async function getAdminCaseDetail(slug: string) {
  const row = await getAdminCaseBySlug(slug);

  if (!row) {
    throw new ApiError(404, 'not_found', 'Case was not found');
  }

  const versions = await db
    .select(selectCaseVersionFields())
    .from(schema.caseVersions)
    .where(eq(schema.caseVersions.caseId, row.id))
    .orderBy(desc(schema.caseVersions.publishedAt), desc(schema.caseVersions.createdAt));

  const [versionsByCaseId, imagesByCaseId] = await Promise.all([
    findCurrentPublishedVersions([row.id]),
    findCaseImages([row.id]),
  ]);

  return {
    case: serializeAdminCase(
      row,
      versionsByCaseId.get(row.id) ?? null,
      imagesByCaseId.get(row.id) ?? [],
    ),
    versions: versions.map(serializeAdminCaseVersion),
  };
}

export async function createAdminCase(input: {
  body: CreateCaseRequest;
  principal: AdminPrincipal;
  requestId?: string;
}) {
  const now = new Date();
  const lifecycleStatus = input.body.lifecycleStatus;
  const [row] = await db
    .insert(schema.cases)
    .values({
      slug: input.body.slug,
      title: input.body.title,
      summary: input.body.summary ?? null,
      description: input.body.description ?? null,
      lifecycleStatus,
      publishedAt:
        input.body.publishedAt !== undefined
          ? input.body.publishedAt
            ? new Date(input.body.publishedAt)
            : null
          : lifecycleStatus === 'published'
            ? now
            : null,
      createdAt: now,
      updatedAt: now,
    })
    .returning(selectAdminCaseFields());

  const serialized = serializeAdminCase(row, null);

  await writeCaseAuditLog({
    principal: input.principal,
    action: 'case.create',
    targetType: 'case',
    targetId: row.id,
    after: serialized,
    requestId: input.requestId,
  });

  return {
    case: serialized,
  };
}

export async function updateAdminCase(input: {
  slug: string;
  body: UpdateCaseRequest;
  principal: AdminPrincipal;
  requestId?: string;
}) {
  const before = await getAdminCaseDetail(input.slug);
  const now = new Date();

  const [row] = await db
    .update(schema.cases)
    .set({
      title: input.body.title,
      summary: input.body.summary,
      description: input.body.description,
      lifecycleStatus: input.body.lifecycleStatus,
      publishedAt:
        input.body.publishedAt !== undefined
          ? input.body.publishedAt
            ? new Date(input.body.publishedAt)
            : null
          : input.body.lifecycleStatus === 'published' && !before.case.publishedAt
            ? now
            : undefined,
      updatedAt: now,
    })
    .where(eq(schema.cases.slug, input.slug))
    .returning(selectAdminCaseFields());

  if (!row) {
    throw new ApiError(404, 'not_found', 'Case was not found');
  }

  const [versionsByCaseId, imagesByCaseId] = await Promise.all([
    findCurrentPublishedVersions([row.id]),
    findCaseImages([row.id]),
  ]);
  const serialized = serializeAdminCase(
    row,
    versionsByCaseId.get(row.id) ?? null,
    imagesByCaseId.get(row.id) ?? [],
  );

  await writeCaseAuditLog({
    principal: input.principal,
    action: 'case.update',
    targetType: 'case',
    targetId: row.id,
    before,
    after: serialized,
    requestId: input.requestId,
  });

  return {
    case: serialized,
  };
}

export async function updateAdminCaseImages(input: {
  slug: string;
  body: UpdateCaseImagesRequest;
  principal: AdminPrincipal;
  requestId?: string;
}) {
  const before = await getAdminCaseDetail(input.slug);
  const caseRow = await getAdminCaseBySlug(input.slug);

  if (!caseRow) {
    throw new ApiError(404, 'not_found', 'Case was not found');
  }

  const mediaAssetIds = input.body.images.map((image) => image.mediaAssetId);
  const uniqueMediaAssetIds = [...new Set(mediaAssetIds)];

  if (uniqueMediaAssetIds.length !== mediaAssetIds.length) {
    throw new ApiError(400, 'validation_failed', 'Case images must not contain duplicate media assets');
  }

  if (uniqueMediaAssetIds.length > 0) {
    const assets = await db
      .select({ id: schema.mediaAssets.id })
      .from(schema.mediaAssets)
      .where(inArray(schema.mediaAssets.id, uniqueMediaAssetIds));

    if (assets.length !== uniqueMediaAssetIds.length) {
      throw new ApiError(400, 'validation_failed', 'One or more media assets do not exist');
    }
  }

  const now = new Date();

  await db.transaction(async (tx) => {
    await tx.delete(schema.caseMediaAssets).where(eq(schema.caseMediaAssets.caseId, caseRow.id));

    if (input.body.images.length > 0) {
      await tx.insert(schema.caseMediaAssets).values(
        input.body.images.map((image, index) => ({
          caseId: caseRow.id,
          mediaAssetId: image.mediaAssetId,
          sortOrder: image.sortOrder ?? index,
          createdAt: now,
          updatedAt: now,
        })),
      );
    }

    await tx
      .update(schema.cases)
      .set({
        updatedAt: now,
      })
      .where(eq(schema.cases.id, caseRow.id));
  });

  const after = await getAdminCaseDetail(input.slug);

  await writeCaseAuditLog({
    principal: input.principal,
    action: 'case.images.update',
    targetType: 'case',
    targetId: caseRow.id,
    before: before.case.images,
    after: after.case.images,
    requestId: input.requestId,
  });

  return {
    case: after.case,
  };
}

export async function createAdminCaseVersion(input: {
  slug: string;
  body: CreateCaseVersionRequest;
  principal: AdminPrincipal;
  requestId?: string;
}) {
  const caseRow = await getAdminCaseBySlug(input.slug);

  if (!caseRow) {
    throw new ApiError(404, 'not_found', 'Case was not found');
  }

  const now = new Date();
  const [version] = await db
    .insert(schema.caseVersions)
    .values({
      caseId: caseRow.id,
      version: input.body.version,
      artifactUrl: input.body.artifactUrl,
      artifactStorageKey: input.body.artifactStorageKey,
      checksumSha256: input.body.checksumSha256,
      sizeBytes: input.body.sizeBytes,
      contentType: input.body.contentType,
      supportedBoardTypes: input.body.supportedBoardTypes,
      requiredCapabilities: input.body.requiredCapabilities,
      minimumFirmwareVersion: input.body.minimumFirmwareVersion ?? null,
      recommendedFirmwareVersion: input.body.recommendedFirmwareVersion ?? null,
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    })
    .returning(selectCaseVersionFields());

  await writeCaseAuditLog({
    principal: input.principal,
    action: 'case_version.create',
    targetType: 'case_version',
    targetId: version.id,
    after: serializeAdminCaseVersion(version),
    requestId: input.requestId,
  });

  return {
    version: serializeAdminCaseVersion(version),
  };
}

export async function publishAdminCaseVersion(input: {
  slug: string;
  versionId: string;
  principal: AdminPrincipal;
  requestId?: string;
}) {
  const caseRow = await getAdminCaseBySlug(input.slug);

  if (!caseRow) {
    throw new ApiError(404, 'not_found', 'Case was not found');
  }

  const [before] = await db
    .select(selectCaseVersionFields())
    .from(schema.caseVersions)
    .where(and(eq(schema.caseVersions.id, input.versionId), eq(schema.caseVersions.caseId, caseRow.id)))
    .limit(1);

  if (!before) {
    throw new ApiError(404, 'not_found', 'Case version was not found');
  }

  const now = new Date();
  const [version] = await db
    .update(schema.caseVersions)
    .set({
      publishedAt: before.publishedAt ?? now,
      updatedAt: now,
    })
    .where(eq(schema.caseVersions.id, before.id))
    .returning(selectCaseVersionFields());

  await writeCaseAuditLog({
    principal: input.principal,
    action: 'case_version.publish',
    targetType: 'case_version',
    targetId: version.id,
    before: serializeAdminCaseVersion(before),
    after: serializeAdminCaseVersion(version),
    requestId: input.requestId,
  });

  return {
    version: serializeAdminCaseVersion(version),
  };
}

export async function listPublishedCases(input: { cursor?: string; limit?: number }) {
  const limit = input.limit ?? DEFAULT_LIMIT;
  const decodedCursor = decodeCursor(input.cursor);
  const rows = await db
    .select({
      id: schema.cases.id,
      slug: schema.cases.slug,
      title: schema.cases.title,
      summary: schema.cases.summary,
      description: schema.cases.description,
      publishedAt: schema.cases.publishedAt,
      updatedAt: schema.cases.updatedAt,
    })
    .from(schema.cases)
    .where(
      and(
        eq(schema.cases.lifecycleStatus, 'published'),
        isNotNull(schema.cases.publishedAt),
        decodedCursor
          ? or(
              lt(schema.cases.publishedAt, decodedCursor.publishedAt),
              and(
                eq(schema.cases.publishedAt, decodedCursor.publishedAt),
                lt(schema.cases.id, decodedCursor.id),
              ),
            )
          : undefined,
      ),
    )
    .orderBy(desc(schema.cases.publishedAt), desc(schema.cases.id))
    .limit(limit + 1);

  const pageRows = rows.slice(0, limit);
  const caseIds = pageRows.map((row) => row.id);
  const [versionsByCaseId, imagesByCaseId] = await Promise.all([
    findCurrentPublishedVersions(caseIds),
    findCaseImages(caseIds),
  ]);
  const nextRow = rows.length > limit ? pageRows.at(-1) : null;

  return {
    items: pageRows.map((row) =>
      serializePublicCaseSummary(
        row,
        versionsByCaseId.get(row.id) ?? null,
        imagesByCaseId.get(row.id) ?? [],
      ),
    ),
    pageInfo: {
      nextCursor:
        nextRow?.publishedAt
          ? encodeCursor({
              publishedAt: nextRow.publishedAt.toISOString(),
              id: nextRow.id,
            })
          : null,
      hasNextPage: rows.length > limit,
    },
  };
}

export async function getPublishedCaseDetail(slug: string) {
  const [row] = await db
    .select({
      id: schema.cases.id,
      slug: schema.cases.slug,
      title: schema.cases.title,
      summary: schema.cases.summary,
      description: schema.cases.description,
      publishedAt: schema.cases.publishedAt,
      updatedAt: schema.cases.updatedAt,
    })
    .from(schema.cases)
    .where(
      and(
        eq(schema.cases.slug, slug),
        eq(schema.cases.lifecycleStatus, 'published'),
      ),
    )
    .limit(1);

  if (!row) {
    throw new ApiError(404, 'not_found', 'Published case was not found');
  }

  const [versionsByCaseId, imagesByCaseId] = await Promise.all([
    findCurrentPublishedVersions([row.id]),
    findCaseImages([row.id]),
  ]);

  return {
    case: serializePublicCaseDetail(
      row,
      versionsByCaseId.get(row.id) ?? null,
      imagesByCaseId.get(row.id) ?? [],
    ),
  };
}

export async function findPublishedCaseWithCurrentVersion(slug: string) {
  const [row] = await db
    .select({
      id: schema.cases.id,
      slug: schema.cases.slug,
      title: schema.cases.title,
      summary: schema.cases.summary,
      description: schema.cases.description,
      publishedAt: schema.cases.publishedAt,
      updatedAt: schema.cases.updatedAt,
    })
    .from(schema.cases)
    .where(
      and(
        eq(schema.cases.slug, slug),
        eq(schema.cases.lifecycleStatus, 'published'),
      ),
    )
    .limit(1);

  if (!row) {
    return null;
  }

  const versionsByCaseId = await findCurrentPublishedVersions([row.id]);

  return {
    case: row,
    version: versionsByCaseId.get(row.id) ?? null,
  };
}
