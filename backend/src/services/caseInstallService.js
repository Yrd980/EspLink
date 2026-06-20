const prisma = require('../config/database');
const { deviceSupportsCase, firmwareLinkMatches } = require('./boardCompatibilityService');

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

function serviceError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function rejectClientControlledFields(input = {}) {
  const forbidden = FORBIDDEN_CLIENT_FIELDS.find((field) => input[field] !== undefined);
  if (forbidden) throw serviceError(400, `${forbidden} is server-controlled`);
}

function routeDeviceIdToMac(deviceId) {
  return typeof deviceId === 'string' ? deviceId.replace(/-/g, ':') : '';
}

async function requestInstall(userId, input = {}) {
  rejectClientControlledFields(input);

  const caseId = Number(input.case_id);
  const deviceMac = routeDeviceIdToMac(input.device_id);
  if (!Number.isInteger(caseId) || caseId <= 0) throw serviceError(400, 'invalid case_id');
  if (!deviceMac) throw serviceError(400, 'invalid device_id');

  const [appCase, device] = await Promise.all([
    prisma.appCase.findFirst({
      where: { id: caseId, is_active: true },
      include: {
        board_types: true,
        firmware_links: { include: { firmware_release: true } },
      },
    }),
    prisma.device.findFirst({ where: { mac_address: deviceMac, wechat_user_id: userId } }),
  ]);

  if (!appCase) throw serviceError(404, 'case not found');
  if (!device) throw serviceError(404, 'device not found');
  if (!deviceSupportsCase(device, appCase)) return { status: 'not_compatible' };

  const link = appCase.firmware_links.find((item) => firmwareLinkMatches(item, device.board_type, 'stable'));
  if (!link?.firmware_release?.is_active) return { status: 'release_inactive' };

  const data = {
    wechat_user_id: userId,
    app_case_id: appCase.id,
    device_mac: device.mac_address,
    firmware_release_id: link.firmware_release.id,
    status: device.is_online ? 'requested' : 'device_offline',
  };
  const record = await prisma.appInstallRequest.create({ data });
  return { status: data.status, request_id: Number(record.id) };
}

async function listInstallRequests(userId) {
  return prisma.appInstallRequest.findMany({
    where: { wechat_user_id: userId },
    orderBy: { created_at: 'desc' },
    include: {
      app_case: true,
      firmware_release: true,
    },
  });
}

module.exports = {
  rejectClientControlledFields,
  routeDeviceIdToMac,
  requestInstall,
  listInstallRequests,
};
