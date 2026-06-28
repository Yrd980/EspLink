export type ApiErrorCode =
  | 'unauthorized'
  | 'forbidden'
  | 'validation_failed'
  | 'not_found'
  | 'conflict'
  | 'internal_error'
  | 'device_offline'
  | 'deployment_in_progress'
  | 'compatibility_failed'
  | 'provisioning_session_expired';

export type ApiErrorBody = {
  code: ApiErrorCode;
  message: string;
  requestId: string;
  details?: Record<string, unknown>;
};

export type PageInfo = {
  nextCursor: string | null;
  hasNextPage: boolean;
};

export type PaginatedResponse<T> = {
  items: T[];
  pageInfo: PageInfo;
};

export type AdminPermission =
  | 'cases:manage'
  | 'recommendations:manage'
  | 'devices:read'
  | 'devices:manage'
  | 'ota:manage'
  | 'users:read'
  | 'audit:read';

export type PublicationLifecycleStatus = 'draft' | 'published' | 'disabled' | 'archived';
export type RecommendationCtaType = 'external_url' | 'contact_text' | 'contact_qr';
export type CaseDeploymentStatus =
  | 'queued'
  | 'sent_to_device'
  | 'downloading'
  | 'applying'
  | 'succeeded'
  | 'failed';

export type AdminAuthMeResponse = {
  admin: {
    userId: string;
    authingSubject: string;
    permissions: AdminPermission[];
  };
};

export type AdminAuthTokenResponse = {
  accessToken: string;
};

export type DeviceSummary = {
  id: string;
  hardwareId: string;
  displayName: string | null;
  boardType: string | null;
  firmwareVersion: string | null;
  isOnline: boolean;
  lastSeenAt: string | null;
  activeCaseVersionId: string | null;
};

export type CapabilitySummary = {
  boardType: string | null;
  firmwareVersion: string | null;
  supportedCapabilities: string[];
  commandAvailability: Record<string, { available: boolean; reason: string | null }>;
  caseCompatibilityInputs: {
    boardType: string | null;
    firmwareVersion: string | null;
    capabilities: string[];
  };
};

export type AdminDeviceDetailResponse = {
  device: DeviceSummary & { ownerUserId: string | null };
  capabilitySummary: CapabilitySummary;
  activeCase: {
    caseId: string;
    slug: string;
    title: string;
    caseVersionId: string;
    version: string;
  } | null;
  latestCapabilityReport: {
    id: string;
    boardType: string | null;
    firmwareVersion: string | null;
    reportedAt: string;
    rawFacts: Record<string, unknown>;
  } | null;
};

export type AdminUser = {
  id: string;
  displayName: string | null;
  avatarUrl: string | null;
  authingSubject: string | null;
  externalIdentityId: string | null;
  deviceCount: number;
  lastDeviceSeenAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PublicMediaAsset = {
  id: string;
  url: string;
  contentType: string;
  sizeBytes: number | null;
  checksumSha256: string | null;
};

export type AdminCaseVersion = {
  id: string;
  caseId: string;
  version: string;
  artifactUrl: string;
  artifactStorageKey: string;
  checksumSha256: string;
  sizeBytes: number;
  contentType: string;
  supportedBoardTypes: string[];
  requiredCapabilities: string[];
  minimumFirmwareVersion: string | null;
  recommendedFirmwareVersion: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AdminCase = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  description: string | null;
  images: PublicMediaAsset[];
  lifecycleStatus: PublicationLifecycleStatus;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  currentVersion: AdminCaseVersion | null;
};

export type CaseDeployment = {
  id: string;
  deviceId: string;
  caseVersionId: string;
  status: CaseDeploymentStatus;
  failureReason: string | null;
  deviceErrorCode: string | null;
  deviceErrorMessage: string | null;
  queuedAt: string;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AdminMediaAsset = {
  id: string;
  storageKey: string;
  url: string;
  contentType: string;
  sizeBytes: number | null;
  checksumSha256: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AdminMallRecommendation = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  image: { id: string; url: string; contentType: string; sizeBytes: number | null } | null;
  cta: { type: RecommendationCtaType; value: string };
  sortOrder: number;
  publishedAt: string | null;
  updatedAt: string;
  lifecycleStatus: PublicationLifecycleStatus;
  imageMediaAssetId: string | null;
  createdAt: string;
};

export type FirmwareRelease = {
  id: string;
  version: string;
  boardType: string;
  releaseChannel: string;
  lifecycleStatus: PublicationLifecycleStatus;
  artifactUrl: string;
  checksumSha256: string;
  sizeBytes: number;
  releaseNotes: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type FirmwareOtaStatus = 'started' | 'success' | 'download_failed' | 'sha_mismatch' | 'failed';

export type FirmwareOtaAttempt = {
  id: string;
  deviceId: string;
  firmwareReleaseId: string | null;
  fromVersion: string | null;
  targetVersion: string | null;
  boardType: string | null;
  status: FirmwareOtaStatus;
  bytesWritten: number | null;
  errorCode: string | null;
  errorMessage: string | null;
  requestId: string | null;
  reportedAt: string;
};

export type AuditLog = {
  id: string;
  actorUserId: string | null;
  authingSubject: string | null;
  permission: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  before: unknown | null;
  after: unknown | null;
  requestId: string | null;
  createdAt: string;
};
