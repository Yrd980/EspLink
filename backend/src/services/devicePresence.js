const prisma = require('../config/database');
const { touchDevice } = require('../utils/dbTime');

async function markConnected(mac) {
  return touchDevice(mac, { is_online: true });
}

async function markHeartbeat(mac) {
  return touchDevice(mac, { is_online: true });
}

async function markDisconnected(mac) {
  return prisma.device.update({
    where: { mac_address: mac },
    data: { is_online: false },
  });
}

function normalizeStaleMinutes(staleMinutes) {
  const minutes = Number(staleMinutes);
  if (!Number.isInteger(minutes) || minutes <= 0) {
    throw new Error('staleMinutes must be a positive integer');
  }
  return minutes;
}

async function expireStale({ staleMinutes = 2 } = {}) {
  const minutes = normalizeStaleMinutes(staleMinutes);
  const staleBefore = new Date(Date.now() - minutes * 60 * 1000);
  const { count } = await prisma.device.updateMany({
    where: {
      is_online: true,
      last_seen: { lt: staleBefore },
    },
    data: { is_online: false },
  });
  return count;
}

module.exports = { markConnected, markHeartbeat, markDisconnected, expireStale };
