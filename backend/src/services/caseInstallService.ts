import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../config/database';
import { appCaseBoardTypes, appCaseFirmwareLinks, appCases, appInstallRequests, devices, firmwareReleases } from '../db/schema';

import boardCompatibilityService from './boardCompatibilityService';

const FORBIDDEN_CLIENT_FIELDS = [
  'artifact_url',
  'sha256',
  'firmware_version',
  'version',
  'payload',
  'command_payload',
  'openid',
  'user_id',
  'wechat_user_id',
  'owner',
];

function serviceError(statusCode: number, message: string) {
  const error = new Error(message) as Error & { statusCode: number };
  error.statusCode = statusCode;
  return error;
}

function rejectClientControlledFields(input: Record<string, unknown> = {}) {
  const forbidden = FORBIDDEN_CLIENT_FIELDS.find((field) => input[field] !== undefined);
  if (forbidden) throw serviceError(400, `${forbidden} is server-controlled`);
}

function routeDeviceIdToMac(deviceId: unknown) {
  return typeof deviceId === 'string' ? deviceId.replace(/-/g, ':') : '';
}

async function loadAppCase(caseId: number) {
  const [row] = await db
    .select({
      id: appCases.id,
      slug: appCases.slug,
      name: appCases.name,
      summary: appCases.summary,
      description: appCases.description,
      cover_url: appCases.coverUrl,
      difficulty: appCases.difficulty,
      is_active: appCases.isActive,
      sort_order: appCases.sortOrder,
    })
    .from(appCases)
    .where(and(eq(appCases.id, caseId), eq(appCases.isActive, true)))
    .limit(1);
  if (!row) return null;

  const boardTypes = await db
    .select({
      app_case_id: appCaseBoardTypes.appCaseId,
      board_type: appCaseBoardTypes.boardType,
    })
    .from(appCaseBoardTypes)
    .where(eq(appCaseBoardTypes.appCaseId, row.id));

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
        artifact_url: firmwareReleases.artifactUrl,
        sha256: firmwareReleases.sha256,
        size_bytes: firmwareReleases.sizeBytes,
        channel: firmwareReleases.channel,
        is_active: firmwareReleases.isActive,
        force_update: firmwareReleases.forceUpdate,
        release_notes: firmwareReleases.releaseNotes,
      },
    })
    .from(appCaseFirmwareLinks)
    .leftJoin(firmwareReleases, eq(firmwareReleases.id, appCaseFirmwareLinks.firmwareReleaseId))
    .where(eq(appCaseFirmwareLinks.appCaseId, row.id));

  return { ...row, board_types: boardTypes, firmware_links: firmwareLinks };
}

async function requestInstall(userId: number, input: Record<string, unknown> = {}) {
  rejectClientControlledFields(input);

  const caseId = Number(input.case_id);
  const deviceMac = routeDeviceIdToMac(input.device_id);
  if (!Number.isInteger(caseId) || caseId <= 0) throw serviceError(400, 'invalid case_id');
  if (!deviceMac) throw serviceError(400, 'invalid device_id');

  const [appCase, device] = await Promise.all([
    loadAppCase(caseId),
    db
      .select({
        macAddress: devices.macAddress,
        boardType: devices.boardType,
        isOnline: devices.isOnline,
        wechatUserId: devices.wechatUserId,
      })
      .from(devices)
      .where(and(eq(devices.macAddress, deviceMac), eq(devices.wechatUserId, userId)))
      .limit(1)
      .then((rows) => rows[0] || null),
  ]);

  if (!appCase) throw serviceError(404, 'case not found');
  if (!device) throw serviceError(404, 'device not found');
  if (!boardCompatibilityService.deviceSupportsCase(device, appCase)) return { status: 'not_compatible' };

  const link = (appCase.firmware_links || []).find((item: any) =>
    boardCompatibilityService.firmwareLinkMatches(item, device.boardType, 'stable')
  );
  if (!link?.firmware_release?.is_active) return { status: 'release_inactive' };

  const [record] = await db
    .insert(appInstallRequests)
    .values({
      wechatUserId: userId,
      appCaseId: appCase.id,
      deviceMac,
      firmwareReleaseId: link.firmware_release.id,
      status: device.isOnline ? 'requested' : 'device_offline',
    })
    .returning({
      id: appInstallRequests.id,
      status: appInstallRequests.status,
    });

  return { status: record.status, request_id: Number(record.id) };
}

async function listInstallRequests(userId: number) {
  const rows = await db
    .select({
      id: appInstallRequests.id,
      wechatUserId: appInstallRequests.wechatUserId,
      appCaseId: appInstallRequests.appCaseId,
      deviceMac: appInstallRequests.deviceMac,
      firmwareReleaseId: appInstallRequests.firmwareReleaseId,
      status: appInstallRequests.status,
      errorMessage: appInstallRequests.errorMessage,
      createdAt: appInstallRequests.createdAt,
      updatedAt: appInstallRequests.updatedAt,
    })
    .from(appInstallRequests)
    .where(eq(appInstallRequests.wechatUserId, userId))
    .orderBy(desc(appInstallRequests.createdAt));

  const caseIds = [...new Set(rows.map((row) => row.appCaseId))];
  const releaseIds = [...new Set(rows.map((row) => row.firmwareReleaseId))];
  const [casesRows, releaseRows] = await Promise.all([
    caseIds.length ? db.select().from(appCases).where(inArray(appCases.id, caseIds)) : Promise.resolve([]),
    releaseIds.length ? db.select().from(firmwareReleases).where(inArray(firmwareReleases.id, releaseIds)) : Promise.resolve([]),
  ]);

  const caseMap = new Map(casesRows.map((item) => [item.id, item]));
  const releaseMap = new Map(releaseRows.map((item) => [item.id, item]));

  return rows.map((row) => ({
    id: row.id,
    wechat_user_id: row.wechatUserId,
    app_case_id: row.appCaseId,
    device_mac: row.deviceMac,
    firmware_release_id: row.firmwareReleaseId,
    status: row.status,
    error_message: row.errorMessage,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
    app_case: caseMap.get(row.appCaseId) || null,
    firmware_release: releaseMap.get(row.firmwareReleaseId) || null,
  }));
}

export {
  rejectClientControlledFields,
  routeDeviceIdToMac,
  requestInstall,
  listInstallRequests,
};
