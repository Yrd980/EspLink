import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  real,
  text,
  timestamp,
  varchar,
  bigserial,
  bigint,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const tenants = pgTable('tenants', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  level: varchar('level', { length: 20 }).notNull().default('free'),
  dailyLimit: integer('daily_limit').notNull().default(1000),
  monthlyLimit: integer('monthly_limit').notNull().default(10000),
  usageAlertWebhook: text('usage_alert_webhook'),
  alertThreshold: real('alert_threshold').notNull().default(0.8),
  aiModel: varchar('ai_model', { length: 64 }),
  createdAt: timestamp('created_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
});

export const apiKeys = pgTable('api_keys', {
  id: varchar('id', { length: 64 }).primaryKey(),
  tenantId: integer('tenant_id').notNull(),
  name: varchar('name', { length: 255 }),
  macAddress: varchar('mac_address', { length: 64 }),
  deviceLimit: integer('device_limit').notNull().default(1),
  dailyLimit: integer('daily_limit'),
  monthlyLimit: integer('monthly_limit'),
  usedToday: integer('used_today').notNull().default(0),
  usedMonth: integer('used_month').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  expiresAt: timestamp('expires_at', { mode: 'date', precision: 0 }),
  createdAt: timestamp('created_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
});

export const wechatUsers = pgTable('wechat_users', {
  id: serial('id').primaryKey(),
  openid: varchar('openid', { length: 128 }).notNull().unique(),
  nickname: varchar('nickname', { length: 255 }),
  createdAt: timestamp('created_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
});

export const devices = pgTable('devices', {
  macAddress: varchar('mac_address', { length: 64 }).primaryKey(),
  apiKeyId: varchar('api_key_id', { length: 64 }),
  tenantId: integer('tenant_id'),
  deviceId: varchar('device_id', { length: 128 }),
  deviceCert: text('device_cert'),
  name: varchar('name', { length: 255 }),
  firmware: varchar('firmware', { length: 64 }),
  lastSeen: timestamp('last_seen', { mode: 'date', precision: 0 }),
  isOnline: boolean('is_online').notNull().default(false),
  isPaired: boolean('is_paired').notNull().default(false),
  pairedAt: timestamp('paired_at', { mode: 'date', precision: 0 }),
  createdAt: timestamp('created_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  deviceKey: varchar('device_key', { length: 128 }),
  boardType: varchar('board_type', { length: 64 }),
  capabilities: text('capabilities'),
  wechatUserId: integer('wechat_user_id'),
}, (table) => ({
  apiKeyIdx: index('devices_api_key_id_idx').on(table.apiKeyId),
  tenantIdx: index('devices_tenant_id_idx').on(table.tenantId),
  deviceIdIdx: index('devices_device_id_idx').on(table.deviceId),
  deviceKeyIdx: index('devices_device_key_idx').on(table.deviceKey),
  wechatUserIdx: index('devices_wechat_user_id_idx').on(table.wechatUserId),
}));

export const usageLogs = pgTable('usage_logs', {
  id: bigserial('id', { mode: 'bigint' }).primaryKey(),
  apiKeyId: varchar('api_key_id', { length: 64 }),
  deviceMac: varchar('device_mac', { length: 64 }),
  deviceId: varchar('device_id', { length: 128 }),
  model: varchar('model', { length: 64 }),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  latencyMs: integer('latency_ms'),
  success: boolean('success').notNull().default(true),
  errorMsg: text('error_msg'),
  timestamp: timestamp('timestamp', { mode: 'date', precision: 0 }).notNull().defaultNow(),
}, (table) => ({
  timestampIdx: index('usage_logs_timestamp_idx').on(table.timestamp),
  apiKeyIdx: index('usage_logs_api_key_id_idx').on(table.apiKeyId),
  deviceIdIdx: index('usage_logs_device_id_idx').on(table.deviceId),
}));

export const llmProviders = pgTable('llm_providers', {
  id: serial('id').primaryKey(),
  provider: varchar('provider', { length: 64 }).notNull().unique(),
  apiKey: varchar('api_key', { length: 512 }).notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
});

export const usageHourly = pgTable('usage_hourly', {
  id: bigserial('id', { mode: 'bigint' }).primaryKey(),
  apiKeyId: varchar('api_key_id', { length: 64 }).notNull(),
  tenantId: integer('tenant_id').notNull(),
  hourTimestamp: timestamp('hour_timestamp', { mode: 'date', precision: 0 }).notNull(),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  callCount: integer('call_count').notNull().default(0),
  successCount: integer('success_count').notNull().default(0),
  failCount: integer('fail_count').notNull().default(0),
}, (table) => ({
  apiKeyHourUnique: uniqueIndex('usage_hourly_api_key_id_hour_timestamp_idx').on(table.apiKeyId, table.hourTimestamp),
  tenantHourIdx: index('usage_hourly_tenant_id_hour_timestamp_idx').on(table.tenantId, table.hourTimestamp),
}));

export const firmwareReleases = pgTable('firmware_releases', {
  id: serial('id').primaryKey(),
  boardType: varchar('board_type', { length: 64 }).notNull(),
  version: varchar('version', { length: 64 }).notNull(),
  artifactUrl: text('artifact_url').notNull(),
  sha256: varchar('sha256', { length: 128 }).notNull(),
  sizeBytes: integer('size_bytes'),
  channel: varchar('channel', { length: 32 }).notNull().default('stable'),
  isActive: boolean('is_active').notNull().default(true),
  forceUpdate: boolean('force_update').notNull().default(false),
  releaseNotes: text('release_notes'),
  createdAt: timestamp('created_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
}, (table) => ({
  boardChannelVersionUnique: uniqueIndex('firmware_releases_board_type_channel_version_key').on(table.boardType, table.channel, table.version),
  boardChannelActiveIdx: index('firmware_releases_board_type_channel_is_active_idx').on(table.boardType, table.channel, table.isActive),
  boardVersionIdx: index('firmware_releases_board_type_version_idx').on(table.boardType, table.version),
}));

export const firmwareOtaAttempts = pgTable('firmware_ota_attempts', {
  id: bigserial('id', { mode: 'bigint' }).primaryKey(),
  macAddress: varchar('mac_address', { length: 64 }).notNull(),
  boardType: varchar('board_type', { length: 64 }).notNull(),
  fromVersion: varchar('from_version', { length: 64 }),
  targetVersion: varchar('target_version', { length: 64 }).notNull(),
  releaseId: integer('release_id'),
  status: varchar('status', { length: 32 }).notNull(),
  errorCode: varchar('error_code', { length: 64 }),
  errorMessage: text('error_message'),
  bytesWritten: integer('bytes_written'),
  startedAt: timestamp('started_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  finishedAt: timestamp('finished_at', { mode: 'date', precision: 0 }),
  createdAt: timestamp('created_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
}, (table) => ({
  macStartedIdx: index('firmware_ota_attempts_mac_address_started_at_idx').on(table.macAddress, table.startedAt),
  releaseStatusIdx: index('firmware_ota_attempts_release_id_status_idx').on(table.releaseId, table.status),
  boardTargetIdx: index('firmware_ota_attempts_board_type_target_version_idx').on(table.boardType, table.targetVersion),
}));

export const productionKeys = pgTable('production_keys', {
  id: serial('id').primaryKey(),
  macAddress: varchar('mac_address', { length: 64 }).notNull().unique(),
  sn: varchar('sn', { length: 128 }),
  pskHash: varchar('psk_hash', { length: 128 }).notNull(),
  pskEncrypted: text('psk_encrypted'),
  isActive: boolean('is_active').notNull().default(true),
  lastNonce: varchar('last_nonce', { length: 128 }),
  lastSeenAt: timestamp('last_seen_at', { mode: 'date', precision: 0 }),
  createdAt: timestamp('created_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
}, (table) => ({
  snIdx: index('production_keys_sn_idx').on(table.sn),
  activeIdx: index('production_keys_is_active_idx').on(table.isActive),
}));

export const userAddresses = pgTable('user_addresses', {
  id: serial('id').primaryKey(),
  wechatUserId: integer('wechat_user_id').notNull(),
  name: varchar('name', { length: 64 }).notNull(),
  phone: varchar('phone', { length: 32 }).notNull(),
  province: varchar('province', { length: 64 }),
  city: varchar('city', { length: 64 }),
  district: varchar('district', { length: 64 }),
  detail: text('detail').notNull(),
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: timestamp('created_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
}, (table) => ({
  userDefaultIdx: index('user_addresses_wechat_user_id_is_default_idx').on(table.wechatUserId, table.isDefault),
}));

export const boardProducts = pgTable('board_products', {
  id: serial('id').primaryKey(),
  slug: varchar('slug', { length: 128 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull(),
  boardType: varchar('board_type', { length: 64 }).notNull(),
  summary: varchar('summary', { length: 512 }),
  description: text('description'),
  coverUrl: text('cover_url'),
  priceCents: integer('price_cents'),
  priceLabel: varchar('price_label', { length: 64 }),
  stockStatus: varchar('stock_status', { length: 32 }).notNull().default('in_stock'),
  isActive: boolean('is_active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
}, (table) => ({
  activeSortIdx: index('board_products_is_active_sort_order_id_idx').on(table.isActive, table.sortOrder, table.id),
  boardActiveIdx: index('board_products_board_type_is_active_idx').on(table.boardType, table.isActive),
}));

export const boardOrders = pgTable('board_orders', {
  id: serial('id').primaryKey(),
  orderNo: varchar('order_no', { length: 64 }).notNull().unique(),
  wechatUserId: integer('wechat_user_id').notNull(),
  productId: integer('product_id').notNull(),
  addressId: integer('address_id'),
  quantity: integer('quantity').notNull().default(1),
  unitPriceCents: integer('unit_price_cents'),
  priceLabelSnapshot: varchar('price_label_snapshot', { length: 64 }),
  currency: varchar('currency', { length: 8 }).notNull().default('CNY'),
  status: varchar('status', { length: 32 }).notNull().default('submitted'),
  paymentStatus: varchar('payment_status', { length: 32 }).notNull().default('unpaid'),
  payProvider: varchar('pay_provider', { length: 32 }),
  payTradeNo: varchar('pay_trade_no', { length: 128 }),
  remark: text('remark'),
  createdAt: timestamp('created_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
}, (table) => ({
  userCreatedIdx: index('board_orders_wechat_user_id_created_at_idx').on(table.wechatUserId, table.createdAt),
  productIdx: index('board_orders_product_id_idx').on(table.productId),
  addressIdx: index('board_orders_address_id_idx').on(table.addressId),
}));

export const appCases = pgTable('app_cases', {
  id: serial('id').primaryKey(),
  slug: varchar('slug', { length: 128 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull(),
  summary: varchar('summary', { length: 512 }),
  description: text('description'),
  coverUrl: text('cover_url'),
  difficulty: varchar('difficulty', { length: 32 }).notNull().default('starter'),
  isActive: boolean('is_active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
}, (table) => ({
  activeSortIdx: index('app_cases_is_active_sort_order_id_idx').on(table.isActive, table.sortOrder, table.id),
}));

export const appCaseBoardTypes = pgTable('app_case_board_types', {
  id: serial('id').primaryKey(),
  appCaseId: integer('app_case_id').notNull(),
  boardType: varchar('board_type', { length: 64 }).notNull(),
}, (table) => ({
  appCaseBoardTypeUnique: uniqueIndex('app_case_board_types_app_case_id_board_type_idx').on(table.appCaseId, table.boardType),
  boardCaseIdx: index('app_case_board_types_board_type_app_case_id_idx').on(table.boardType, table.appCaseId),
}));

export const appCaseFirmwareLinks = pgTable('app_case_firmware_links', {
  id: serial('id').primaryKey(),
  appCaseId: integer('app_case_id').notNull(),
  boardType: varchar('board_type', { length: 64 }).notNull(),
  firmwareReleaseId: integer('firmware_release_id').notNull(),
  channel: varchar('channel', { length: 32 }).notNull().default('stable'),
}, (table) => ({
  caseBoardChannelUnique: uniqueIndex('app_case_firmware_links_app_case_id_board_type_channel_idx').on(table.appCaseId, table.boardType, table.channel),
  boardChannelIdx: index('app_case_firmware_links_board_type_channel_idx').on(table.boardType, table.channel),
  releaseIdx: index('app_case_firmware_links_firmware_release_id_idx').on(table.firmwareReleaseId),
}));

export const appInstallRequests = pgTable('app_install_requests', {
  id: bigserial('id', { mode: 'bigint' }).primaryKey(),
  wechatUserId: integer('wechat_user_id').notNull(),
  appCaseId: integer('app_case_id').notNull(),
  deviceMac: varchar('device_mac', { length: 64 }).notNull(),
  firmwareReleaseId: integer('firmware_release_id').notNull(),
  status: varchar('status', { length: 32 }).notNull(),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
}, (table) => ({
  userCreatedIdx: index('app_install_requests_wechat_user_id_created_at_idx').on(table.wechatUserId, table.createdAt),
  deviceCreatedIdx: index('app_install_requests_device_mac_created_at_idx').on(table.deviceMac, table.createdAt),
  appCaseIdx: index('app_install_requests_app_case_id_idx').on(table.appCaseId),
  releaseIdx: index('app_install_requests_firmware_release_id_idx').on(table.firmwareReleaseId),
}));
