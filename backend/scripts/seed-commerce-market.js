const { PrismaClient } = require('@prisma/client');
const {
  normalizeBoardType,
  sameBoardType,
} = require('../src/services/boardCompatibilityService');

const BOARD_PRODUCT_SEED = {
  slug: 'esplink-v1-starter',
  name: 'EspLink V1 Starter Board',
  board_type: 'esplink-v1',
  summary: 'WiFi provisioning, device binding, and OTA-ready ESP32 starter board.',
  description: 'A first supported board for EspLink Mini Program provisioning and application cases.',
  price_label: 'Contact us',
  stock_status: 'preorder',
  is_active: true,
  sort_order: 10,
};

const APP_CASE_SEED = {
  slug: 'esplink-v1-hello-ota',
  name: 'Hello OTA',
  summary: 'A starter case that validates board binding and OTA release delivery.',
  description: 'Use this case to confirm that the board can receive a known active firmware release.',
  difficulty: 'starter',
  is_active: true,
  sort_order: 10,
};

function validateBoardType(boardType) {
  const normalized = normalizeBoardType(boardType);
  if (!normalized) {
    throw new Error(`Unknown board_type: ${boardType}`);
  }
  return normalized;
}

function validateFirmwareReleaseForBoard(release, boardType) {
  if (!release) {
    throw new Error(`No active firmware release found for ${boardType}`);
  }
  if (!release.is_active) {
    throw new Error(`Firmware release ${release.id} is inactive`);
  }
  if (!sameBoardType(release.board_type, boardType)) {
    throw new Error(`Firmware release ${release.id} is for ${release.board_type}, not ${boardType}`);
  }
}

function validatePublishableCase(appCase) {
  if (!appCase?.is_active) return;
  if (!Array.isArray(appCase.board_types) || appCase.board_types.length === 0) {
    throw new Error('Active app case requires board_types');
  }
  if (!Array.isArray(appCase.firmware_links) || appCase.firmware_links.length === 0) {
    throw new Error('Active app case requires firmware_links');
  }
  for (const item of appCase.board_types) {
    validateBoardType(item.board_type || item);
  }
}

async function seedCommerceMarket(prisma = new PrismaClient()) {
  const boardType = validateBoardType(BOARD_PRODUCT_SEED.board_type);
  const release = await prisma.firmwareRelease.findFirst({
    where: { board_type: boardType, channel: 'stable', is_active: true },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
  });

  validateFirmwareReleaseForBoard(release, boardType);

  const product = await prisma.boardProduct.upsert({
    where: { slug: BOARD_PRODUCT_SEED.slug },
    create: { ...BOARD_PRODUCT_SEED, board_type: boardType },
    update: { ...BOARD_PRODUCT_SEED, board_type: boardType },
  });

  const appCase = await prisma.appCase.upsert({
    where: { slug: APP_CASE_SEED.slug },
    create: APP_CASE_SEED,
    update: APP_CASE_SEED,
  });

  await prisma.appCaseBoardType.upsert({
    where: { app_case_id_board_type: { app_case_id: appCase.id, board_type: boardType } },
    create: { app_case_id: appCase.id, board_type: boardType },
    update: {},
  });

  await prisma.appCaseFirmwareLink.upsert({
    where: {
      app_case_id_board_type_channel: {
        app_case_id: appCase.id,
        board_type: boardType,
        channel: 'stable',
      },
    },
    create: {
      app_case_id: appCase.id,
      board_type: boardType,
      firmware_release_id: release.id,
      channel: 'stable',
    },
    update: { firmware_release_id: release.id },
  });

  return { product, appCase, release };
}

if (require.main === module) {
  const prisma = new PrismaClient();
  seedCommerceMarket(prisma)
    .then((result) => {
      console.log(`Seeded ${result.product.slug} and ${result.appCase.slug}`);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

module.exports = {
  BOARD_PRODUCT_SEED,
  APP_CASE_SEED,
  seedCommerceMarket,
  validateBoardType,
  validateFirmwareReleaseForBoard,
  validatePublishableCase,
};
