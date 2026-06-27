import { and, desc, eq, gte, lt, lte, or } from 'drizzle-orm';
import type { AuditLog, AuditLogListQuery } from '../../contracts/http';
import { db, schema } from '../../db';
import { ApiError } from '../../lib/api-error';

const DEFAULT_LIMIT = 20;

type AuditLogRow = {
  id: string;
  actorUserId: string | null;
  authingSubject: string | null;
  permission: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  before: unknown;
  after: unknown;
  requestId: string | null;
  createdAt: Date;
};

type AuditCursor = {
  createdAt: string;
  id: string;
};

function encodeCursor(cursor: AuditCursor) {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

function decodeCursor(cursor: string | undefined) {
  if (!cursor) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as Partial<AuditCursor>;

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

function serializeAuditLog(row: AuditLogRow): AuditLog {
  return {
    id: row.id,
    actorUserId: row.actorUserId,
    authingSubject: row.authingSubject,
    permission: row.permission,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    before: row.before ?? null,
    after: row.after ?? null,
    requestId: row.requestId,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listAuditLogs(input: AuditLogListQuery) {
  const limit = input.limit ?? DEFAULT_LIMIT;
  const decodedCursor = decodeCursor(input.cursor);
  const filters = [
    input.actorUserId ? eq(schema.auditLogs.actorUserId, input.actorUserId) : undefined,
    input.authingSubject ? eq(schema.auditLogs.authingSubject, input.authingSubject) : undefined,
    input.permission ? eq(schema.auditLogs.permission, input.permission) : undefined,
    input.action ? eq(schema.auditLogs.action, input.action) : undefined,
    input.targetType ? eq(schema.auditLogs.targetType, input.targetType) : undefined,
    input.targetId ? eq(schema.auditLogs.targetId, input.targetId) : undefined,
    input.createdFrom ? gte(schema.auditLogs.createdAt, new Date(input.createdFrom)) : undefined,
    input.createdTo ? lte(schema.auditLogs.createdAt, new Date(input.createdTo)) : undefined,
    decodedCursor
      ? or(
          lt(schema.auditLogs.createdAt, decodedCursor.createdAt),
          and(
            eq(schema.auditLogs.createdAt, decodedCursor.createdAt),
            lt(schema.auditLogs.id, decodedCursor.id),
          ),
        )
      : undefined,
  ];

  const rows = await db
    .select({
      id: schema.auditLogs.id,
      actorUserId: schema.auditLogs.actorUserId,
      authingSubject: schema.auditLogs.authingSubject,
      permission: schema.auditLogs.permission,
      action: schema.auditLogs.action,
      targetType: schema.auditLogs.targetType,
      targetId: schema.auditLogs.targetId,
      before: schema.auditLogs.before,
      after: schema.auditLogs.after,
      requestId: schema.auditLogs.requestId,
      createdAt: schema.auditLogs.createdAt,
    })
    .from(schema.auditLogs)
    .where(and(...filters))
    .orderBy(desc(schema.auditLogs.createdAt), desc(schema.auditLogs.id))
    .limit(limit + 1);

  const pageRows = rows.slice(0, limit);
  const nextRow = rows.length > limit ? pageRows.at(-1) : null;

  return {
    items: pageRows.map(serializeAuditLog),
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
