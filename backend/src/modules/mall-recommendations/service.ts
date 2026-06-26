import { and, desc, eq, gt, isNotNull, lt, or } from 'drizzle-orm';
import type {
  AdminMallRecommendation,
  CreateMallRecommendationRequest,
  PublicMallRecommendation,
  UpdateMallRecommendationRequest,
} from '../../contracts/http';
import { db, schema } from '../../db';
import { ApiError } from '../../lib/api-error';
import type { AdminPrincipal } from '../../lib/principals';

const DEFAULT_LIMIT = 20;

type RecommendationRow = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  imageMediaAssetId: string | null;
  sortOrder: number;
  lifecycleStatus: 'draft' | 'published' | 'disabled' | 'archived';
  ctaType: 'external_url' | 'contact_text' | 'contact_qr';
  ctaValue: string;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  imageId: string | null;
  imageUrl: string | null;
  imageContentType: string | null;
  imageSizeBytes: number | null;
};

type RecommendationCursor = {
  sortOrder: number;
  publishedAt: string | null;
  id: string;
};

function encodeCursor(cursor: RecommendationCursor) {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

function decodeCursor(cursor: string | undefined) {
  if (!cursor) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as Partial<RecommendationCursor>;

    if (typeof parsed.sortOrder !== 'number' || !parsed.id) {
      throw new Error('Missing cursor fields');
    }

    const publishedAt = parsed.publishedAt ? new Date(parsed.publishedAt) : null;

    if (publishedAt && Number.isNaN(publishedAt.getTime())) {
      throw new Error('Invalid cursor date');
    }

    return {
      sortOrder: parsed.sortOrder,
      publishedAt,
      id: parsed.id,
    };
  } catch {
    throw new ApiError(400, 'validation_failed', 'Invalid cursor');
  }
}

function serializePublicRecommendation(row: RecommendationRow): PublicMallRecommendation {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    image:
      row.imageId && row.imageUrl && row.imageContentType
        ? {
            id: row.imageId,
            url: row.imageUrl,
            contentType: row.imageContentType,
            sizeBytes: row.imageSizeBytes,
          }
        : null,
    cta: {
      type: row.ctaType,
      value: row.ctaValue,
    },
    sortOrder: row.sortOrder,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeAdminRecommendation(row: RecommendationRow): AdminMallRecommendation {
  return {
    ...serializePublicRecommendation(row),
    lifecycleStatus: row.lifecycleStatus,
    imageMediaAssetId: row.imageMediaAssetId,
    createdAt: row.createdAt.toISOString(),
  };
}

function selectRecommendationFields() {
  return {
    id: schema.mallRecommendations.id,
    slug: schema.mallRecommendations.slug,
    title: schema.mallRecommendations.title,
    description: schema.mallRecommendations.description,
    imageMediaAssetId: schema.mallRecommendations.imageMediaAssetId,
    sortOrder: schema.mallRecommendations.sortOrder,
    lifecycleStatus: schema.mallRecommendations.lifecycleStatus,
    ctaType: schema.mallRecommendations.ctaType,
    ctaValue: schema.mallRecommendations.ctaValue,
    publishedAt: schema.mallRecommendations.publishedAt,
    createdAt: schema.mallRecommendations.createdAt,
    updatedAt: schema.mallRecommendations.updatedAt,
    imageId: schema.mediaAssets.id,
    imageUrl: schema.mediaAssets.url,
    imageContentType: schema.mediaAssets.contentType,
    imageSizeBytes: schema.mediaAssets.sizeBytes,
  };
}

function validateCta(input: { ctaType: string; ctaValue: string }) {
  if (input.ctaType === 'external_url') {
    try {
      const url = new URL(input.ctaValue);

      if (!['http:', 'https:'].includes(url.protocol)) {
        throw new Error('Unsupported protocol');
      }
    } catch {
      throw new ApiError(400, 'validation_failed', 'external_url CTA must be a valid HTTP URL');
    }
  }

  if (input.ctaType === 'contact_text' && input.ctaValue.trim().length === 0) {
    throw new ApiError(400, 'validation_failed', 'contact_text CTA must not be empty');
  }

  if (input.ctaType === 'contact_qr' && input.ctaValue.trim().length === 0) {
    throw new ApiError(400, 'validation_failed', 'contact_qr CTA must reference a media asset id');
  }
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
    permission: 'recommendations:manage',
    action: input.action,
    targetType: 'mall_recommendation',
    targetId: input.targetId,
    before: input.before,
    after: input.after,
    requestId: input.requestId,
  });
}

async function getRecommendationBySlug(slug: string) {
  const [row] = await db
    .select(selectRecommendationFields())
    .from(schema.mallRecommendations)
    .leftJoin(schema.mediaAssets, eq(schema.mallRecommendations.imageMediaAssetId, schema.mediaAssets.id))
    .where(eq(schema.mallRecommendations.slug, slug))
    .limit(1);

  return row ?? null;
}

export async function listPublishedRecommendations(input: { cursor?: string; limit?: number }) {
  const limit = input.limit ?? DEFAULT_LIMIT;
  const decodedCursor = decodeCursor(input.cursor);
  const rows = await db
    .select(selectRecommendationFields())
    .from(schema.mallRecommendations)
    .leftJoin(schema.mediaAssets, eq(schema.mallRecommendations.imageMediaAssetId, schema.mediaAssets.id))
    .where(
      and(
        eq(schema.mallRecommendations.lifecycleStatus, 'published'),
        isNotNull(schema.mallRecommendations.publishedAt),
        decodedCursor
          ? or(
              gt(schema.mallRecommendations.sortOrder, decodedCursor.sortOrder),
              and(
                eq(schema.mallRecommendations.sortOrder, decodedCursor.sortOrder),
                decodedCursor.publishedAt
                  ? lt(schema.mallRecommendations.publishedAt, decodedCursor.publishedAt)
                  : undefined,
              ),
              and(
                eq(schema.mallRecommendations.sortOrder, decodedCursor.sortOrder),
                decodedCursor.publishedAt
                  ? eq(schema.mallRecommendations.publishedAt, decodedCursor.publishedAt)
                  : undefined,
                lt(schema.mallRecommendations.id, decodedCursor.id),
              ),
            )
          : undefined,
      ),
    )
    .orderBy(schema.mallRecommendations.sortOrder, desc(schema.mallRecommendations.publishedAt), desc(schema.mallRecommendations.id))
    .limit(limit + 1);

  const pageRows = rows.slice(0, limit);
  const nextRow = rows.length > limit ? pageRows.at(-1) : null;

  return {
    items: pageRows.map(serializePublicRecommendation),
    pageInfo: {
      nextCursor: nextRow
        ? encodeCursor({
            sortOrder: nextRow.sortOrder,
            publishedAt: nextRow.publishedAt?.toISOString() ?? null,
            id: nextRow.id,
          })
        : null,
      hasNextPage: rows.length > limit,
    },
  };
}

export async function getPublishedRecommendationDetail(slug: string) {
  const row = await getRecommendationBySlug(slug);

  if (!row || row.lifecycleStatus !== 'published') {
    throw new ApiError(404, 'not_found', 'Published mall recommendation was not found');
  }

  return {
    recommendation: serializePublicRecommendation(row),
  };
}

export async function listAdminRecommendations(input: { cursor?: string; limit?: number }) {
  const limit = input.limit ?? DEFAULT_LIMIT;
  const decodedCursor = decodeCursor(input.cursor);
  const rows = await db
    .select(selectRecommendationFields())
    .from(schema.mallRecommendations)
    .leftJoin(schema.mediaAssets, eq(schema.mallRecommendations.imageMediaAssetId, schema.mediaAssets.id))
    .where(
      decodedCursor
        ? or(
            gt(schema.mallRecommendations.sortOrder, decodedCursor.sortOrder),
            and(
              eq(schema.mallRecommendations.sortOrder, decodedCursor.sortOrder),
              decodedCursor.publishedAt
                ? lt(schema.mallRecommendations.publishedAt, decodedCursor.publishedAt)
                : undefined,
            ),
            and(
              eq(schema.mallRecommendations.sortOrder, decodedCursor.sortOrder),
              decodedCursor.publishedAt
                ? eq(schema.mallRecommendations.publishedAt, decodedCursor.publishedAt)
                : undefined,
              lt(schema.mallRecommendations.id, decodedCursor.id),
            ),
          )
        : undefined,
    )
    .orderBy(schema.mallRecommendations.sortOrder, desc(schema.mallRecommendations.publishedAt), desc(schema.mallRecommendations.id))
    .limit(limit + 1);

  const pageRows = rows.slice(0, limit);
  const nextRow = rows.length > limit ? pageRows.at(-1) : null;

  return {
    items: pageRows.map(serializeAdminRecommendation),
    pageInfo: {
      nextCursor: nextRow
        ? encodeCursor({
            sortOrder: nextRow.sortOrder,
            publishedAt: nextRow.publishedAt?.toISOString() ?? null,
            id: nextRow.id,
          })
        : null,
      hasNextPage: rows.length > limit,
    },
  };
}

export async function createAdminRecommendation(input: {
  body: CreateMallRecommendationRequest;
  principal: AdminPrincipal;
  requestId?: string;
}) {
  validateCta({ ctaType: input.body.ctaType, ctaValue: input.body.ctaValue });

  const now = new Date();
  const [row] = await db
    .insert(schema.mallRecommendations)
    .values({
      slug: input.body.slug,
      title: input.body.title,
      description: input.body.description ?? null,
      imageMediaAssetId: input.body.imageMediaAssetId ?? null,
      sortOrder: input.body.sortOrder ?? 0,
      lifecycleStatus: input.body.lifecycleStatus,
      ctaType: input.body.ctaType,
      ctaValue: input.body.ctaValue,
      publishedAt:
        input.body.lifecycleStatus === 'published'
          ? input.body.publishedAt
            ? new Date(input.body.publishedAt)
            : now
          : input.body.publishedAt
            ? new Date(input.body.publishedAt)
            : null,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ slug: schema.mallRecommendations.slug });

  const recommendation = await getRecommendationBySlug(row.slug);

  await writeAuditLog({
    principal: input.principal,
    action: 'mall_recommendation.create',
    targetId: recommendation!.id,
    after: recommendation,
    requestId: input.requestId,
  });

  return {
    recommendation: serializeAdminRecommendation(recommendation!),
  };
}

export async function updateAdminRecommendation(input: {
  slug: string;
  body: UpdateMallRecommendationRequest;
  principal: AdminPrincipal;
  requestId?: string;
}) {
  const before = await getRecommendationBySlug(input.slug);

  if (!before) {
    throw new ApiError(404, 'not_found', 'Mall recommendation was not found');
  }

  const ctaType = input.body.ctaType ?? before.ctaType;
  const ctaValue = input.body.ctaValue ?? before.ctaValue;
  validateCta({ ctaType, ctaValue });

  const now = new Date();

  await db
    .update(schema.mallRecommendations)
    .set({
      title: input.body.title,
      description: input.body.description,
      imageMediaAssetId: input.body.imageMediaAssetId,
      sortOrder: input.body.sortOrder,
      lifecycleStatus: input.body.lifecycleStatus,
      ctaType: input.body.ctaType,
      ctaValue: input.body.ctaValue,
      publishedAt:
        input.body.publishedAt !== undefined
          ? input.body.publishedAt
            ? new Date(input.body.publishedAt)
            : null
          : input.body.lifecycleStatus === 'published' && !before.publishedAt
            ? now
            : undefined,
      updatedAt: now,
    })
    .where(eq(schema.mallRecommendations.id, before.id));

  const after = await getRecommendationBySlug(input.slug);

  await writeAuditLog({
    principal: input.principal,
    action: 'mall_recommendation.update',
    targetId: before.id,
    before,
    after,
    requestId: input.requestId,
  });

  return {
    recommendation: serializeAdminRecommendation(after!),
  };
}
