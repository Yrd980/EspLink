import 'dotenv/config';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../src/config/database';
import {
  appCaseBoardTypes,
  appCaseFirmwareLinks,
  appCases,
  boardProducts,
  firmwareReleases,
} from '../src/db/schema';
import { normalizeBoardType, sameBoardType } from '../src/services/boardCompatibilityService';

type SeedBoardProduct = {
  slug: string;
  name: string;
  board_type: string;
  summary: string;
  description: string;
  price_label: string;
  stock_status: string;
  is_active: boolean;
  sort_order: number;
};

type SeedAppCase = {
  slug: string;
  name: string;
  summary: string;
  description: string;
  difficulty: string;
  is_active: boolean;
  sort_order: number;
};

type FirmwareReleaseRow = {
  id: number;
  boardType: string;
  channel: string;
  isActive: boolean;
};

const BOARD_PRODUCT_SEED: SeedBoardProduct = {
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

const APP_CASE_SEED: SeedAppCase = {
  slug: 'esplink-v1-hello-ota',
  name: 'Hello OTA',
  summary: 'A starter case that validates board binding and OTA release delivery.',
  description: 'Use this case to confirm that the board can receive a known active firmware release.',
  difficulty: 'starter',
  is_active: true,
  sort_order: 10,
};

function validateBoardType(boardType: string) {
  const normalized = normalizeBoardType(boardType);
  if (!normalized) {
    throw new Error(`Unknown board_type: ${boardType}`);
  }
  return normalized;
}

function validateFirmwareReleaseForBoard(release: FirmwareReleaseRow | undefined, boardType: string) {
  if (!release) {
    throw new Error(`No active firmware release found for ${boardType}`);
  }
  if (!release.isActive) {
    throw new Error(`Firmware release ${release.id} is inactive`);
  }
  if (!sameBoardType(release.boardType, boardType)) {
    throw new Error(`Firmware release ${release.id} is for ${release.boardType}, not ${boardType}`);
  }
}

function validatePublishableCase(appCase: Record<string, unknown>) {
  if (!appCase || appCase.is_active === false || appCase.isActive === false) {
    return;
  }

  const boardTypes = Array.isArray(appCase.board_types)
    ? appCase.board_types
    : Array.isArray(appCase.boardTypes)
      ? appCase.boardTypes
      : Array.isArray(appCase.supported_board_types)
        ? appCase.supported_board_types
        : [];
  const firmwareLinks = Array.isArray(appCase.firmware_links)
    ? appCase.firmware_links
    : Array.isArray(appCase.firmwareLinks)
      ? appCase.firmwareLinks
      : [];

  if (boardTypes.length === 0) {
    throw new Error('Active app case requires board_types');
  }
  if (firmwareLinks.length === 0) {
    throw new Error('Active app case requires firmware_links');
  }

  for (const item of boardTypes) {
    const boardType = typeof item === 'string' ? item : (item as { board_type?: string; boardType?: string }).board_type ?? (item as { boardType?: string }).boardType;
    validateBoardType(boardType || '');
  }
}

async function seedCommerceMarket() {
  const boardType = validateBoardType(BOARD_PRODUCT_SEED.board_type);
  const [release] = await db
    .select({
      id: firmwareReleases.id,
      boardType: firmwareReleases.boardType,
      channel: firmwareReleases.channel,
      isActive: firmwareReleases.isActive,
    })
    .from(firmwareReleases)
    .where(and(eq(firmwareReleases.boardType, boardType), eq(firmwareReleases.channel, 'stable'), eq(firmwareReleases.isActive, true)))
    .orderBy(desc(firmwareReleases.createdAt), desc(firmwareReleases.id))
    .limit(1);

  validateFirmwareReleaseForBoard(release, boardType);

  const [product] = await db
    .insert(boardProducts)
    .values({
      slug: BOARD_PRODUCT_SEED.slug,
      name: BOARD_PRODUCT_SEED.name,
      boardType,
      summary: BOARD_PRODUCT_SEED.summary,
      description: BOARD_PRODUCT_SEED.description,
      priceLabel: BOARD_PRODUCT_SEED.price_label,
      stockStatus: BOARD_PRODUCT_SEED.stock_status,
      isActive: BOARD_PRODUCT_SEED.is_active,
      sortOrder: BOARD_PRODUCT_SEED.sort_order,
    })
    .onConflictDoUpdate({
      target: boardProducts.slug,
      set: {
        name: BOARD_PRODUCT_SEED.name,
        boardType,
        summary: BOARD_PRODUCT_SEED.summary,
        description: BOARD_PRODUCT_SEED.description,
        priceLabel: BOARD_PRODUCT_SEED.price_label,
        stockStatus: BOARD_PRODUCT_SEED.stock_status,
        isActive: BOARD_PRODUCT_SEED.is_active,
        sortOrder: BOARD_PRODUCT_SEED.sort_order,
        updatedAt: new Date(),
      },
    })
    .returning();

  const [appCase] = await db
    .insert(appCases)
    .values({
      slug: APP_CASE_SEED.slug,
      name: APP_CASE_SEED.name,
      summary: APP_CASE_SEED.summary,
      description: APP_CASE_SEED.description,
      difficulty: APP_CASE_SEED.difficulty,
      isActive: APP_CASE_SEED.is_active,
      sortOrder: APP_CASE_SEED.sort_order,
    })
    .onConflictDoUpdate({
      target: appCases.slug,
      set: {
        name: APP_CASE_SEED.name,
        summary: APP_CASE_SEED.summary,
        description: APP_CASE_SEED.description,
        difficulty: APP_CASE_SEED.difficulty,
        isActive: APP_CASE_SEED.is_active,
        sortOrder: APP_CASE_SEED.sort_order,
        updatedAt: new Date(),
      },
    })
    .returning();

  validatePublishableCase({
    is_active: appCase.isActive,
    board_types: [boardType],
    firmware_links: [{ board_type: boardType, firmware_release_id: release.id, channel: 'stable' }],
  });

  await db
    .insert(appCaseBoardTypes)
    .values({
      appCaseId: appCase.id,
      boardType,
    })
    .onConflictDoNothing({
      target: [appCaseBoardTypes.appCaseId, appCaseBoardTypes.boardType],
    });

  await db
    .insert(appCaseFirmwareLinks)
    .values({
      appCaseId: appCase.id,
      boardType,
      firmwareReleaseId: release.id,
      channel: 'stable',
    })
    .onConflictDoUpdate({
      target: [appCaseFirmwareLinks.appCaseId, appCaseFirmwareLinks.boardType, appCaseFirmwareLinks.channel],
      set: {
        firmwareReleaseId: release.id,
      },
    });

  return { product, appCase, release };
}

if (process.argv[1] && process.argv[1].endsWith('seed-commerce-market.ts')) {
  seedCommerceMarket()
    .then((result) => {
      console.log(`Seeded ${result.product.slug} and ${result.appCase.slug}`);
    })
    .catch((error: Error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}

export {
  APP_CASE_SEED,
  BOARD_PRODUCT_SEED,
  seedCommerceMarket,
  validateBoardType,
  validateFirmwareReleaseForBoard,
  validatePublishableCase,
};
