const prisma = require('../config/database');

const ADDRESS_FIELDS = ['name', 'phone', 'province', 'city', 'district', 'detail', 'is_default'];

function profilePatch(input = {}) {
  return {
    ...(typeof input.nickname === 'string' && { nickname: input.nickname.trim() || null }),
  };
}

function addressData(input = {}) {
  const data = {};
  for (const field of ADDRESS_FIELDS) {
    if (input[field] !== undefined) data[field] = input[field];
  }
  return data;
}

function requireAddressFields(data) {
  for (const field of ['name', 'phone', 'detail']) {
    if (!data[field]) {
      const error = new Error(`${field} is required`);
      error.statusCode = 400;
      throw error;
    }
  }
}

async function getMe(userId) {
  const [user, defaultAddress, deviceCount, orderCount] = await Promise.all([
    prisma.wechatUser.findUnique({ where: { id: userId }, select: { id: true, nickname: true, created_at: true } }),
    prisma.userAddress.findFirst({ where: { wechat_user_id: userId, is_default: true } }),
    prisma.device.count({ where: { wechat_user_id: userId } }),
    prisma.boardOrder.count({ where: { wechat_user_id: userId } }),
  ]);

  return {
    user,
    default_address: defaultAddress,
    device_count: deviceCount,
    order_count: orderCount,
  };
}

async function updateMe(userId, input) {
  return prisma.wechatUser.update({
    where: { id: userId },
    data: profilePatch(input),
    select: { id: true, nickname: true, created_at: true },
  });
}

async function listAddresses(userId) {
  return prisma.userAddress.findMany({
    where: { wechat_user_id: userId },
    orderBy: [{ is_default: 'desc' }, { id: 'desc' }],
  });
}

async function createAddress(userId, input) {
  const data = addressData(input);
  requireAddressFields(data);
  return prisma.userAddress.create({
    data: { ...data, wechat_user_id: userId },
  });
}

async function updateAddress(userId, id, input) {
  const address = await prisma.userAddress.findFirst({ where: { id, wechat_user_id: userId } });
  if (!address) return null;
  return prisma.userAddress.update({
    where: { id },
    data: addressData(input),
  });
}

module.exports = {
  profilePatch,
  addressData,
  getMe,
  updateMe,
  listAddresses,
  createAddress,
  updateAddress,
};
