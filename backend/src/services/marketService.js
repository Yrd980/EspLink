const jwt = require('jsonwebtoken');
const prisma = require('../config/database');
const { normalizeBoardType } = require('./boardCompatibilityService');

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

function parsePage(query = {}) {
  const limit = Math.max(1, Math.min(MAX_LIMIT, Number.parseInt(query.limit, 10) || DEFAULT_LIMIT));
  const cursor = Number.parseInt(query.cursor, 10);
  return { limit, cursor: Number.isInteger(cursor) && cursor > 0 ? cursor : null };
}

function getOptionalWechatUserId(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    const payload = jwt.verify(authHeader.slice(7), process.env.JWT_SECRET);
    return payload.type === 'wechat' ? payload.userId : null;
  } catch {
    return null;
  }
}

function caseCard(row, compatibleBoardTypes = []) {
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

function releaseSummary(link) {
  const release = link?.firmware_release;
  if (!release || !release.is_active) return null;
  return {
    id: release.id,
    board_type: release.board_type,
    version: release.version,
    channel: release.channel,
  };
}

async function listCases(query = {}, authHeader) {
  const { limit, cursor } = parsePage(query);
  const boardType = normalizeBoardType(query.board_type);
  const userId = getOptionalWechatUserId(authHeader);
  const myDevices = userId
    ? await prisma.device.findMany({
      where: { wechat_user_id: userId },
      select: { mac_address: true, board_type: true },
    })
    : [];

  const where = {
    is_active: true,
    ...(cursor && { id: { gt: cursor } }),
    ...(boardType && { board_types: { some: { board_type: boardType } } }),
  };

  const rows = await prisma.appCase.findMany({
    where,
    orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
    take: limit + 1,
    include: { board_types: true },
  });

  const pageRows = rows.slice(0, limit);
  const deviceBoards = new Set(myDevices.map((device) => normalizeBoardType(device.board_type)).filter(Boolean));
  const list = pageRows.map((row) => {
    const supported = row.board_types.map((item) => item.board_type);
    const card = caseCard(row, supported);
    if (deviceBoards.size > 0) {
      card.compatible_with_my_devices = supported.some((item) => deviceBoards.has(normalizeBoardType(item)));
    }
    return card;
  });

  return {
    list,
    next_cursor: rows.length > limit ? pageRows[pageRows.length - 1].id : null,
  };
}

async function getCaseDetail(slug, authHeader) {
  const userId = getOptionalWechatUserId(authHeader);
  const row = await prisma.appCase.findFirst({
    where: { slug, is_active: true },
    include: {
      board_types: true,
      firmware_links: { include: { firmware_release: true } },
    },
  });
  if (!row) return null;

  const supported = row.board_types.map((item) => item.board_type);
  const devices = userId
    ? await prisma.device.findMany({
      where: {
        wechat_user_id: userId,
        board_type: { in: supported },
      },
      select: {
        mac_address: true,
        name: true,
        board_type: true,
        firmware: true,
        is_online: true,
      },
    })
    : [];

  return {
    ...caseCard(row, supported),
    description: row.description,
    firmware_releases: row.firmware_links.map(releaseSummary).filter(Boolean),
    compatible_devices: devices.map((device) => ({
      id: device.mac_address.replace(/:/g, '-'),
      name: device.name || device.board_type || device.mac_address,
      board_type: device.board_type,
      firmware_version: device.firmware,
      is_online: device.is_online,
    })),
  };
}

module.exports = {
  parsePage,
  caseCard,
  releaseSummary,
  listCases,
  getCaseDetail,
  getOptionalWechatUserId,
};
