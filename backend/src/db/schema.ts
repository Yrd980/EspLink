import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const publicationLifecycleStatus = pgEnum('publication_lifecycle_status', [
  'draft',
  'published',
  'disabled',
  'archived',
]);

export const caseDeploymentStatus = pgEnum('case_deployment_status', [
  'queued',
  'sent_to_device',
  'downloading',
  'applying',
  'succeeded',
  'failed',
]);

export const caseCompatibilityFailureReason = pgEnum('case_compatibility_failure_reason', [
  'firmware_too_low',
  'board_unsupported',
  'capability_missing',
  'case_inactive',
  'case_version_unavailable',
  'artifact_unavailable',
  'device_not_owned',
  'device_capability_unknown',
]);

export const recommendationCtaType = pgEnum('recommendation_cta_type', [
  'external_url',
  'contact_text',
  'contact_qr',
]);

export const firmwareOtaStatus = pgEnum('firmware_ota_status', [
  'started',
  'success',
  'download_failed',
  'sha_mismatch',
  'failed',
]);

const timestamps = {
  createdAt: timestamp('created_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
};

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  displayName: varchar('display_name', { length: 255 }),
  avatarUrl: text('avatar_url'),
  ...timestamps,
});

export const externalIdentities = pgTable(
  'external_identities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id),
    provider: varchar('provider', { length: 64 }).notNull(),
    providerSubject: varchar('provider_subject', { length: 255 }).notNull(),
    authingSubject: varchar('authing_subject', { length: 255 }).notNull(),
    ...timestamps,
  },
  (table) => ({
    providerSubjectUnique: uniqueIndex('external_identities_provider_subject_idx').on(
      table.provider,
      table.providerSubject,
    ),
    authingSubjectUnique: uniqueIndex('external_identities_authing_subject_idx').on(
      table.authingSubject,
    ),
  }),
);

export const devices = pgTable(
  'devices',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    hardwareId: varchar('hardware_id', { length: 128 }).notNull(),
    ownerUserId: uuid('owner_user_id').references(() => users.id),
    displayName: varchar('display_name', { length: 255 }),
    boardType: varchar('board_type', { length: 64 }),
    firmwareVersion: varchar('firmware_version', { length: 64 }),
    isOnline: boolean('is_online').notNull().default(false),
    lastSeenAt: timestamp('last_seen_at', { mode: 'date', precision: 0 }),
    activeCaseVersionId: uuid('active_case_version_id'),
    ...timestamps,
  },
  (table) => ({
    hardwareIdUnique: uniqueIndex('devices_hardware_id_idx').on(table.hardwareId),
    ownerIdx: index('devices_owner_user_id_idx').on(table.ownerUserId),
  }),
);

export const deviceCredentials = pgTable(
  'device_credentials',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    deviceId: uuid('device_id').notNull().references(() => devices.id),
    tokenHash: varchar('token_hash', { length: 128 }).notNull(),
    revokedAt: timestamp('revoked_at', { mode: 'date', precision: 0 }),
    lastUsedAt: timestamp('last_used_at', { mode: 'date', precision: 0 }),
    ...timestamps,
  },
  (table) => ({
    deviceIdx: index('device_credentials_device_id_idx').on(table.deviceId),
    tokenHashUnique: uniqueIndex('device_credentials_token_hash_idx').on(table.tokenHash),
  }),
);

export const provisioningSessions = pgTable(
  'provisioning_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id),
    matchedDeviceId: uuid('matched_device_id').references(() => devices.id),
    expiresAt: timestamp('expires_at', { mode: 'date', precision: 0 }).notNull(),
    consumedAt: timestamp('consumed_at', { mode: 'date', precision: 0 }),
    ...timestamps,
  },
  (table) => ({
    userIdx: index('provisioning_sessions_user_id_idx').on(table.userId),
    matchedDeviceIdx: index('provisioning_sessions_matched_device_id_idx').on(table.matchedDeviceId),
  }),
);

export const deviceCapabilityReports = pgTable(
  'device_capability_reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    deviceId: uuid('device_id').notNull().references(() => devices.id),
    boardType: varchar('board_type', { length: 64 }),
    firmwareVersion: varchar('firmware_version', { length: 64 }),
    rawFacts: jsonb('raw_facts').notNull(),
    reportedAt: timestamp('reported_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  },
  (table) => ({
    deviceReportedIdx: index('device_capability_reports_device_reported_at_idx').on(
      table.deviceId,
      table.reportedAt,
    ),
  }),
);

export const mediaAssets = pgTable('media_assets', {
  id: uuid('id').primaryKey().defaultRandom(),
  storageKey: text('storage_key').notNull(),
  url: text('url').notNull(),
  contentType: varchar('content_type', { length: 128 }).notNull(),
  sizeBytes: integer('size_bytes'),
  checksumSha256: varchar('checksum_sha256', { length: 128 }),
  ...timestamps,
});

export const cases = pgTable(
  'cases',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: varchar('slug', { length: 128 }).notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    summary: varchar('summary', { length: 512 }),
    description: text('description'),
    lifecycleStatus: publicationLifecycleStatus('lifecycle_status').notNull().default('draft'),
    publishedAt: timestamp('published_at', { mode: 'date', precision: 0 }),
    ...timestamps,
  },
  (table) => ({
    slugUnique: uniqueIndex('cases_slug_idx').on(table.slug),
    statusPublishedIdx: index('cases_lifecycle_published_at_idx').on(
      table.lifecycleStatus,
      table.publishedAt,
    ),
  }),
);

export const caseMediaAssets = pgTable(
  'case_media_assets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    caseId: uuid('case_id').notNull().references(() => cases.id),
    mediaAssetId: uuid('media_asset_id').notNull().references(() => mediaAssets.id),
    sortOrder: integer('sort_order').notNull().default(0),
    ...timestamps,
  },
  (table) => ({
    caseSortIdx: index('case_media_assets_case_sort_idx').on(table.caseId, table.sortOrder),
    caseAssetUnique: uniqueIndex('case_media_assets_case_asset_idx').on(
      table.caseId,
      table.mediaAssetId,
    ),
  }),
);

export const caseVersions = pgTable(
  'case_versions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    caseId: uuid('case_id').notNull().references(() => cases.id),
    version: varchar('version', { length: 64 }).notNull(),
    artifactUrl: text('artifact_url').notNull(),
    artifactStorageKey: text('artifact_storage_key').notNull(),
    checksumSha256: varchar('checksum_sha256', { length: 128 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    contentType: varchar('content_type', { length: 128 }).notNull(),
    supportedBoardTypes: jsonb('supported_board_types').notNull(),
    requiredCapabilities: jsonb('required_capabilities').notNull(),
    minimumFirmwareVersion: varchar('minimum_firmware_version', { length: 64 }),
    recommendedFirmwareVersion: varchar('recommended_firmware_version', { length: 64 }),
    publishedAt: timestamp('published_at', { mode: 'date', precision: 0 }),
    ...timestamps,
  },
  (table) => ({
    caseVersionUnique: uniqueIndex('case_versions_case_id_version_idx').on(
      table.caseId,
      table.version,
    ),
  }),
);

export const caseDeployments = pgTable(
  'case_deployments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id),
    deviceId: uuid('device_id').notNull().references(() => devices.id),
    caseVersionId: uuid('case_version_id').notNull().references(() => caseVersions.id),
    status: caseDeploymentStatus('status').notNull().default('queued'),
    failureReason: caseCompatibilityFailureReason('failure_reason'),
    deviceErrorCode: varchar('device_error_code', { length: 128 }),
    deviceErrorMessage: text('device_error_message'),
    lastDeviceState: varchar('last_device_state', { length: 64 }),
    lastDeviceReportedAt: timestamp('last_device_reported_at', { mode: 'date', precision: 0 }),
    queuedAt: timestamp('queued_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', { mode: 'date', precision: 0 }),
    ...timestamps,
  },
  (table) => ({
    deviceStatusIdx: index('case_deployments_device_status_idx').on(table.deviceId, table.status),
    userCreatedIdx: index('case_deployments_user_created_at_idx').on(table.userId, table.createdAt),
  }),
);

export const mallRecommendations = pgTable(
  'mall_recommendations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: varchar('slug', { length: 128 }).notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    description: text('description'),
    imageMediaAssetId: uuid('image_media_asset_id').references(() => mediaAssets.id),
    sortOrder: integer('sort_order').notNull().default(0),
    lifecycleStatus: publicationLifecycleStatus('lifecycle_status').notNull().default('draft'),
    ctaType: recommendationCtaType('cta_type').notNull(),
    ctaValue: text('cta_value').notNull(),
    publishedAt: timestamp('published_at', { mode: 'date', precision: 0 }),
    ...timestamps,
  },
  (table) => ({
    slugUnique: uniqueIndex('mall_recommendations_slug_idx').on(table.slug),
    publicSortIdx: index('mall_recommendations_public_sort_idx').on(
      table.lifecycleStatus,
      table.sortOrder,
      table.publishedAt,
    ),
  }),
);

export const firmwareReleases = pgTable(
  'firmware_releases',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    version: varchar('version', { length: 64 }).notNull(),
    boardType: varchar('board_type', { length: 64 }).notNull(),
    releaseChannel: varchar('release_channel', { length: 32 }).notNull().default('stable'),
    lifecycleStatus: publicationLifecycleStatus('lifecycle_status').notNull().default('draft'),
    artifactUrl: text('artifact_url').notNull(),
    artifactStorageKey: text('artifact_storage_key').notNull(),
    checksumSha256: varchar('checksum_sha256', { length: 128 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    releaseNotes: text('release_notes'),
    publishedAt: timestamp('published_at', { mode: 'date', precision: 0 }),
    ...timestamps,
  },
  (table) => ({
    boardChannelVersionUnique: uniqueIndex('firmware_releases_board_channel_version_idx').on(
      table.boardType,
      table.releaseChannel,
      table.version,
    ),
  }),
);

export const activeFirmwareChannels = pgTable(
  'active_firmware_channels',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    boardType: varchar('board_type', { length: 64 }).notNull(),
    releaseChannel: varchar('release_channel', { length: 32 }).notNull(),
    firmwareReleaseId: uuid('firmware_release_id').notNull().references(() => firmwareReleases.id),
    ...timestamps,
  },
  (table) => ({
    boardChannelUnique: uniqueIndex('active_firmware_channels_board_channel_idx').on(
      table.boardType,
      table.releaseChannel,
    ),
  }),
);

export const firmwareOtaAttempts = pgTable(
  'firmware_ota_attempts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    deviceId: uuid('device_id').notNull().references(() => devices.id),
    firmwareReleaseId: uuid('firmware_release_id').references(() => firmwareReleases.id),
    fromVersion: varchar('from_version', { length: 64 }),
    targetVersion: varchar('target_version', { length: 64 }),
    boardType: varchar('board_type', { length: 64 }),
    status: firmwareOtaStatus('status').notNull(),
    bytesWritten: integer('bytes_written'),
    errorCode: varchar('error_code', { length: 128 }),
    errorMessage: text('error_message'),
    requestId: varchar('request_id', { length: 128 }),
    reportedAt: timestamp('reported_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  },
  (table) => ({
    deviceReportedIdx: index('firmware_ota_attempts_device_reported_at_idx').on(
      table.deviceId,
      table.reportedAt,
    ),
    releaseReportedIdx: index('firmware_ota_attempts_release_reported_at_idx').on(
      table.firmwareReleaseId,
      table.reportedAt,
    ),
    statusReportedIdx: index('firmware_ota_attempts_status_reported_at_idx').on(
      table.status,
      table.reportedAt,
    ),
  }),
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorUserId: uuid('actor_user_id').references(() => users.id),
    authingSubject: varchar('authing_subject', { length: 255 }),
    permission: varchar('permission', { length: 64 }),
    action: varchar('action', { length: 128 }).notNull(),
    targetType: varchar('target_type', { length: 64 }).notNull(),
    targetId: varchar('target_id', { length: 128 }),
    before: jsonb('before'),
    after: jsonb('after'),
    requestId: varchar('request_id', { length: 128 }),
    createdAt: timestamp('created_at', { mode: 'date', precision: 0 }).notNull().defaultNow(),
  },
  (table) => ({
    targetIdx: index('audit_logs_target_idx').on(table.targetType, table.targetId),
    createdIdx: index('audit_logs_created_at_idx').on(table.createdAt),
  }),
);
