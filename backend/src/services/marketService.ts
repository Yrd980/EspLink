import { and, asc, eq, gt, inArray, isNotNull, sql } from 'drizzle-orm';
import jwt from 'jsonwebtoken';
import { db } from '../config/database';
import { appCaseBoardTypes, appCases, appCaseFirmwareLinks, devices, firmwareReleases } from '../db/schema';

import boardCompatibilityService from './boardCompatibilityService';

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

type QueryLike = Record<string, unknown>;

function parsePage(query: QueryLike = {}) {
  const limit = Math.max(1, Math.min(MAX_LIMIT, Number.parseInt(String(query.limit), 10) || DEFAULT_LIMIT));
  const cursor = Number.parseInt(String(query.cursor), 10);
  return { limit, cursor: Number.isInteger(cursor) && cursor > 0 ? cursor : null };
}

function getOptionalWechatUserId(authHeader?: string | null) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    const payload = jwt.verify(authHeader.slice(7), process.env.JWT_SECRET || 'xiaozhi-secret') as {
      type?: string;
      userId?: number;
    };
    return payload.type === 'wechat' ? payload.userId : null;
  } catch {
    return null;
  }
}

function caseCard(row: any, compatibleBoardTypes: string[] = []) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    summary: row.summary,
    cover_url: row.cover_url,
    difficulty: row.difficulty,
    supported_board_types: compatibleBoardTypes,
  };
}

function releaseSummary(link: any) {
  const release = link?.firmware_release;
  if (!release || !release.is_active) return null;
  return {
    id: release.id,
    board_type: release.board_type,
    version: release.version,
    channel: release.channel,
  };
}

async function listCases(query: QueryLike = {}, authHeader?: string | null) {
  const { limit, cursor } = parsePage(query);
  const boardType = boardCompatibilityService.normalizeBoardType(query.board_type as string | undefined);
  const userId = getOptionalWechatUserId(authHeader);
  const myDevices = userId
    ? await db
        .select({
          mac_address: devices.macAddress,
          board_type: devices.boardType,
        })
        .from(devices)
        .where(eq(devices.wechatUserId, userId))
    : [];

  let caseRows = await db
    .select({
      id: appCases.id,
      slug: appCases.slug,
      name: appCases.name,
      summary: appCases.summary,
      cover_url: appCases.coverUrl,
      difficulty: appCases.difficulty,
      sort_order: appCases.sortOrder,
    })
    .from(appCases)
    .where(
      and(
        eq(appCases.isActive, true),
        cursor ? gt(appCases.id, cursor) : undefined
      )
    )
    .orderBy(asc(appCases.sortOrder), asc(appCases.id))
    .limit(limit + 1);

  if (boardType) {
    const matchingCaseIds = await db
      .select({ app_case_id: appCaseBoardTypes.appCaseId })
      .from(appCaseBoardTypes)
      .where(eq(appCaseBoardTypes.boardType, boardType));
    const allowedIds = new Set(matchingCaseIds.map((row) => row.app_case_id));
    caseRows = caseRows.filter((row) => allowedIds.has(row.id));
  }

  const appCaseIds = caseRows.map((row) => row.id);
  const boardTypes = appCaseIds.length
    ? await db
        .select({
          app_case_id: appCaseBoardTypes.appCaseId,
          board_type: appCaseBoardTypes.boardType,
        })
        .from(appCaseBoardTypes)
        .where(inArray(appCaseBoardTypes.appCaseId, appCaseIds))
    : [];
  const boardTypeMap = new Map<number, string[]>();
  for (const row of boardTypes) {
    const current = boardTypeMap.get(row.app_case_id) || [];
    current.push(row.board_type);
    boardTypeMap.set(row.app_case_id, current);
  }

  const pageRows = caseRows.slice(0, limit);
  const deviceBoards = new Set(myDevices.map((device) => boardCompatibilityService.normalizeBoardType(device.board_type)).filter(Boolean));
  const list = pageRows.map((row) => {
    const supported = boardTypeMap.get(row.id) || [];
    const card: any = caseCard(row, supported);
    if (deviceBoards.size > 0) {
      card.compatible_with_my_devices = supported.some((item) => deviceBoards.has(boardCompatibilityService.normalizeBoardType(item)));
    }
    return card;
  });

  return {
    list,
    next_cursor: caseRows.length > limit ? pageRows[pageRows.length - 1]?.id || null : null,
  };
}

async function getCaseDetail(slug: string, authHeader?: string | null) {
  const userId = getOptionalWechatUserId(authHeader);
  const [row] = await db
    .select({
      id: appCases.id,
      slug: appCases.slug,
      name: appCases.name,
      summary: appCases.summary,
      description: appCases.description,
      cover_url: appCases.coverUrl,
      difficulty: appCases.difficulty,
    })
    .from(appCases)
    .where(and(eq(appCases.slug, slug), eq(appCases.isActive, true)))
    .limit(1);
  if (!row) return null;

  const supportedRows = await db
    .select({ board_type: appCaseBoardTypes.boardType })
    .from(appCaseBoardTypes)
    .where(eq(appCaseBoardTypes.appCaseId, row.id));
  const supported = supportedRows.map((item) => item.board_type);

  const firmwareLinks = await db
    .select({
      id: appCaseFirmwareLinks.id,
      app_case_id: appCaseFirmwareLinks.appCaseId,
      board_type: appCaseFirmwareLinks.boardType,
      firmware_release_id: appCaseFirmwareLinks.firmwareReleaseId,
      channel: appCaseFirmwareLinks.channel,
      firmware_release: {
        id: firmwareReleases.id,
        board_type: firmwareReleases.boardType,
        version: firmwareReleases.version,
        channel: firmwareReleases.channel,
        is_active: firmwareReleases.isActive,
      },
    })
    .from(appCaseFirmwareLinks)
    .leftJoin(firmwareReleases, eq(firmwareReleases.id, appCaseFirmwareLinks.firmwareReleaseId))
    .where(eq(appCaseFirmwareLinks.appCaseId, row.id));

  const devicesRows = userId
    ? await db
        .select({
          mac_address: devices.macAddress,
          name: devices.name,
          board_type: devices.boardType,
          firmware: devices.firmware,
          is_online: devices.isOnline,
        })
        .from(devices)
        .where(and(eq(devices.wechatUserId, userId), inArray(devices.boardType, supported)))
    : [];

  return {
    ...caseCard(row, supported),
    description: row.description,
    firmware_releases: firmwareLinks.map(releaseSummary).filter(Boolean),
    compatible_devices: devicesRows.map((device) => ({
      id: device.mac_address.replace(/:/g, '-'),
      name: device.name || device.board_type || device.mac_address,
      board_type: device.board_type,
      firmware_version: device.firmware,
      is_online: device.is_online,
    })),
  };
}

export {
  parsePage,
  caseCard,
  releaseSummary,
  listCases,
  getCaseDetail,
  getOptionalWechatUserId,
};
