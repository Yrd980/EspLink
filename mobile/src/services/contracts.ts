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

export type AuthMeResponse = {
  user: {
    id: string;
    displayName: string | null;
    avatarUrl: string | null;
  };
  externalIdentity: {
    id: string;
    provider: 'authing';
    authingSubject: string;
  };
};

export type AuthTokenResponse = {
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

export type ActiveCaseSummary = {
  caseId: string;
  slug: string;
  title: string;
  caseVersionId: string;
  version: string;
};

export type DeviceDetailResponse = {
  device: DeviceSummary;
  capabilitySummary: CapabilitySummary;
  activeCase: ActiveCaseSummary | null;
};

export type CreateProvisioningSessionResponse = {
  id: string;
  expiresAt: string;
  expiresInSeconds: 600;
};

export type BindDeviceResponse = {
  device: DeviceSummary;
};

export type PublicMediaAsset = {
  id: string;
  url: string;
  contentType: string;
  sizeBytes: number | null;
  checksumSha256?: string | null;
};

export type CaseCompatibilitySummary = {
  supportedBoardTypes: string[];
  requiredCapabilities: string[];
  minimumFirmwareVersion: string | null;
};

export type PublicCaseSummary = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  images: PublicMediaAsset[];
  currentVersion: string | null;
  compatibilitySummary: CaseCompatibilitySummary | null;
  recommendedFirmwareVersion: string | null;
  updatedAt: string;
};

export type PublicCaseDetail = PublicCaseSummary & {
  description: string | null;
};

export type PublicCaseDetailResponse = {
  case: PublicCaseDetail;
};

export type CaseCompatibilityFailureReason =
  | 'firmware_too_low'
  | 'board_unsupported'
  | 'capability_missing'
  | 'case_inactive'
  | 'case_version_unavailable'
  | 'artifact_unavailable'
  | 'device_not_owned'
  | 'device_capability_unknown';

export type CaseCompatibilityResponse = {
  compatible: boolean;
  reason: CaseCompatibilityFailureReason | null;
  message: string | null;
  details?: Record<string, unknown>;
  caseVersion: {
    id: string;
    version: string;
    minimumFirmwareVersion: string | null;
    recommendedFirmwareVersion: string | null;
  } | null;
  capabilitySummary: CapabilitySummary | null;
};

export type CaseDeploymentStatus =
  | 'queued'
  | 'sent_to_device'
  | 'downloading'
  | 'applying'
  | 'succeeded'
  | 'failed';

export type CaseDeployment = {
  id: string;
  deviceId: string;
  caseVersionId: string;
  status: CaseDeploymentStatus;
  failureReason: CaseCompatibilityFailureReason | null;
  deviceErrorCode: string | null;
  deviceErrorMessage: string | null;
  queuedAt: string;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateCaseDeploymentResponse = {
  deployment: CaseDeployment;
};

export type RecommendationCtaType = 'external_url' | 'contact_text' | 'contact_qr';

export type PublicMallRecommendation = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  image: Omit<PublicMediaAsset, 'checksumSha256'> | null;
  cta: {
    type: RecommendationCtaType;
    value: string;
  };
  sortOrder: number;
  publishedAt: string | null;
  updatedAt: string;
};

export type PublicMallRecommendationDetailResponse = {
  recommendation: PublicMallRecommendation;
};

export type FirmwareRelease = {
  id: string;
  version: string;
  boardType: string;
  releaseChannel: string;
  lifecycleStatus: 'draft' | 'published' | 'disabled' | 'archived';
  artifactUrl: string;
  checksumSha256: string;
  sizeBytes: number;
  releaseNotes: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};
