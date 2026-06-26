import { and, desc, eq, inArray, isNotNull, lt, or } from 'drizzle-orm';
import type {
  CaseCompatibilitySummary,
  PublicCaseDetail,
  PublicCaseSummary,
} from '../../contracts/http';
import { db, schema } from '../../db';
import { ApiError } from '../../lib/api-error';

const DEFAULT_LIMIT = 20;

export type CaseRow = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  description: string | null;
  publishedAt: Date | null;
  updatedAt: Date;
};

export type CaseVersionRow = {
  id: string;
  caseId: string;
  version: string;
  artifactUrl: string;
  artifactStorageKey: string;
  checksumSha256: string;
  supportedBoardTypes: unknown;
  requiredCapabilities: unknown;
  minimumFirmwareVersion: string | null;
  recommendedFirmwareVersion: string | null;
  publishedAt: Date | null;
};

type PublicCaseCursor = {
  publishedAt: string;
  id: string;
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
): PublicCaseSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    images: [],
    currentVersion: version?.version ?? null,
    compatibilitySummary: serializeCompatibilitySummary(version),
    recommendedFirmwareVersion: version?.recommendedFirmwareVersion ?? null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializePublicCaseDetail(
  row: CaseRow,
  version: CaseVersionRow | null,
): PublicCaseDetail {
  return {
    ...serializePublicCaseSummary(row, version),
    description: row.description,
  };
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
      supportedBoardTypes: schema.caseVersions.supportedBoardTypes,
      requiredCapabilities: schema.caseVersions.requiredCapabilities,
      minimumFirmwareVersion: schema.caseVersions.minimumFirmwareVersion,
      recommendedFirmwareVersion: schema.caseVersions.recommendedFirmwareVersion,
      publishedAt: schema.caseVersions.publishedAt,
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
  const versionsByCaseId = await findCurrentPublishedVersions(pageRows.map((row) => row.id));
  const nextRow = rows.length > limit ? pageRows.at(-1) : null;

  return {
    items: pageRows.map((row) => serializePublicCaseSummary(row, versionsByCaseId.get(row.id) ?? null)),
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

  const versionsByCaseId = await findCurrentPublishedVersions([row.id]);

  return {
    case: serializePublicCaseDetail(row, versionsByCaseId.get(row.id) ?? null),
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
