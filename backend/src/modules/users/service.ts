import { and, desc, eq, inArray, lt, max, or, sql } from 'drizzle-orm';
import type { AdminUser } from '../../contracts/http';
import { db, schema } from '../../db';
import { ApiError } from '../../lib/api-error';

const DEFAULT_LIMIT = 20;

type UserCursor = {
  createdAt: string;
  id: string;
};

type UserRow = {
  id: string;
  displayName: string | null;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
  externalIdentityId: string | null;
  authingSubject: string | null;
};

function encodeCursor(cursor: UserCursor) {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

function decodeCursor(cursor: string | undefined) {
  if (!cursor) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as Partial<UserCursor>;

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

function serializeUser(
  row: UserRow,
  deviceSummary: { deviceCount: number; lastDeviceSeenAt: Date | null } | undefined,
): AdminUser {
  return {
    id: row.id,
    displayName: row.displayName,
    avatarUrl: row.avatarUrl,
    authingSubject: row.authingSubject,
    externalIdentityId: row.externalIdentityId,
    deviceCount: deviceSummary?.deviceCount ?? 0,
    lastDeviceSeenAt: deviceSummary?.lastDeviceSeenAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listAdminUsers(input: { cursor?: string; limit?: number }) {
  const limit = input.limit ?? DEFAULT_LIMIT;
  const decodedCursor = decodeCursor(input.cursor);

  const rows = await db
    .select({
      id: schema.users.id,
      displayName: schema.users.displayName,
      avatarUrl: schema.users.avatarUrl,
      createdAt: schema.users.createdAt,
      updatedAt: schema.users.updatedAt,
      externalIdentityId: schema.externalIdentities.id,
      authingSubject: schema.externalIdentities.authingSubject,
    })
    .from(schema.users)
    .leftJoin(schema.externalIdentities, eq(schema.users.id, schema.externalIdentities.userId))
    .where(
      decodedCursor
        ? or(
            lt(schema.users.createdAt, decodedCursor.createdAt),
            and(
              eq(schema.users.createdAt, decodedCursor.createdAt),
              lt(schema.users.id, decodedCursor.id),
            ),
          )
        : undefined,
    )
    .orderBy(desc(schema.users.createdAt), desc(schema.users.id))
    .limit(limit + 1);

  const pageRows = rows.slice(0, limit);
  const userIds = pageRows.map((row) => row.id);
  const deviceSummaries = new Map<string, { deviceCount: number; lastDeviceSeenAt: Date | null }>();

  if (userIds.length > 0) {
    const summaries = await db
      .select({
        ownerUserId: schema.devices.ownerUserId,
        deviceCount: sql<number>`count(${schema.devices.id})::int`,
        lastDeviceSeenAt: max(schema.devices.lastSeenAt),
      })
      .from(schema.devices)
      .where(inArray(schema.devices.ownerUserId, userIds))
      .groupBy(schema.devices.ownerUserId);

    for (const summary of summaries) {
      if (summary.ownerUserId) {
        deviceSummaries.set(summary.ownerUserId, {
          deviceCount: summary.deviceCount,
          lastDeviceSeenAt: summary.lastDeviceSeenAt,
        });
      }
    }
  }

  const nextRow = rows.length > limit ? pageRows.at(-1) : null;

  return {
    items: pageRows.map((row) => serializeUser(row, deviceSummaries.get(row.id))),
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
