import { z } from './zod';
import {
  AdminPermissionSchema,
  ApiErrorCodeSchema,
  CaseCompatibilityFailureReasonSchema,
  CaseDeploymentStatusSchema,
  PublicationLifecycleStatusSchema,
  RecommendationCtaTypeSchema,
} from './enums';

export const ApiErrorSchema = z.object({
  code: ApiErrorCodeSchema,
  message: z.string(),
  requestId: z.string(),
  details: z.record(z.string(), z.unknown()).optional(),
});
export type ApiErrorBody = z.infer<typeof ApiErrorSchema>;

export const PageInfoSchema = z.object({
  nextCursor: z.string().nullable(),
  hasNextPage: z.boolean(),
});

export const createPaginatedResponseSchema = <T extends z.ZodTypeAny>(itemSchema: T) =>
  z.object({
    items: z.array(itemSchema),
    pageInfo: PageInfoSchema,
  });

export const RequestIdHeaderSchema = z.object({
  'x-request-id': z.string().optional(),
});

export const AuthMeResponseSchema = z.object({
  user: z.object({
    id: z.string().uuid(),
    displayName: z.string().nullable(),
    avatarUrl: z.string().url().nullable(),
  }),
  externalIdentity: z.object({
    id: z.string().uuid(),
    provider: z.literal('authing'),
    authingSubject: z.string(),
  }),
});
export type AuthMeResponse = z.infer<typeof AuthMeResponseSchema>;

export const AuthTokenRequestSchema = z.object({
  code: z.string().min(1),
  redirectUri: z.string().url(),
  codeVerifier: z.string().min(43).max(128),
});
export type AuthTokenRequest = z.infer<typeof AuthTokenRequestSchema>;

export const AuthTokenResponseSchema = z.object({
  accessToken: z.string().min(1),
});
export type AuthTokenResponse = z.infer<typeof AuthTokenResponseSchema>;

export const AdminAuthMeResponseSchema = z.object({
  admin: z.object({
    userId: z.string().uuid(),
    authingSubject: z.string(),
    permissions: z.array(AdminPermissionSchema),
  }),
});
export type AdminAuthMeResponse = z.infer<typeof AdminAuthMeResponseSchema>;

export const AdminAuthTokenRequestSchema = AuthTokenRequestSchema;
export type AdminAuthTokenRequest = z.infer<typeof AdminAuthTokenRequestSchema>;

export const AdminAuthTokenResponseSchema = AuthTokenResponseSchema;
export type AdminAuthTokenResponse = z.infer<typeof AdminAuthTokenResponseSchema>;

export const AdminUserSchema = z.object({
  id: z.string().uuid(),
  displayName: z.string().nullable(),
  avatarUrl: z.string().url().nullable(),
  authingSubject: z.string().nullable(),
  externalIdentityId: z.string().uuid().nullable(),
  deviceCount: z.number().int().nonnegative(),
  lastDeviceSeenAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type AdminUser = z.infer<typeof AdminUserSchema>;

export const AdminUserListQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type AdminUserListQuery = z.infer<typeof AdminUserListQuerySchema>;

export const AdminUserListResponseSchema = createPaginatedResponseSchema(AdminUserSchema);
export type AdminUserListResponse = z.infer<typeof AdminUserListResponseSchema>;

export const DeviceSummarySchema = z.object({
  id: z.string().uuid(),
  hardwareId: z.string(),
  displayName: z.string().nullable(),
  boardType: z.string().nullable(),
  firmwareVersion: z.string().nullable(),
  isOnline: z.boolean(),
  lastSeenAt: z.string().datetime().nullable(),
  activeCaseVersionId: z.string().uuid().nullable(),
});
export type DeviceSummary = z.infer<typeof DeviceSummarySchema>;

export const DeviceListResponseSchema = createPaginatedResponseSchema(DeviceSummarySchema);
export type DeviceListResponse = z.infer<typeof DeviceListResponseSchema>;

export const CommandAvailabilitySchema = z.record(
  z.string(),
  z.object({
    available: z.boolean(),
    reason: z.string().nullable(),
  }),
);

export const CapabilitySummarySchema = z.object({
  boardType: z.string().nullable(),
  firmwareVersion: z.string().nullable(),
  supportedCapabilities: z.array(z.string()),
  commandAvailability: CommandAvailabilitySchema,
  caseCompatibilityInputs: z.object({
    boardType: z.string().nullable(),
    firmwareVersion: z.string().nullable(),
    capabilities: z.array(z.string()),
  }),
});
export type CapabilitySummary = z.infer<typeof CapabilitySummarySchema>;

export const CapabilityRegistryResponseSchema = z.object({
  capabilities: z.array(
    z.object({
      boardType: z.string(),
      supportedCapabilities: z.array(z.string()),
      commands: z.array(z.string()),
    }),
  ),
});
export type CapabilityRegistryResponse = z.infer<typeof CapabilityRegistryResponseSchema>;

export const DeviceCapabilityReportRequestSchema = z.object({
  boardType: z.string().min(1).max(64),
  firmwareVersion: z.string().min(1).max(64),
  rawFacts: z.record(z.string(), z.unknown()),
});
export type DeviceCapabilityReportRequest = z.infer<
  typeof DeviceCapabilityReportRequestSchema
>;

export const DeviceCapabilityReportResponseSchema = z.object({
  report: z.object({
    id: z.string().uuid(),
    deviceId: z.string().uuid(),
    boardType: z.string(),
    firmwareVersion: z.string(),
    reportedAt: z.string().datetime(),
  }),
  capabilitySummary: CapabilitySummarySchema,
});
export type DeviceCapabilityReportResponse = z.infer<
  typeof DeviceCapabilityReportResponseSchema
>;

export const ActiveCaseSummarySchema = z.object({
  caseId: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  caseVersionId: z.string().uuid(),
  version: z.string(),
});
export type ActiveCaseSummary = z.infer<typeof ActiveCaseSummarySchema>;

export const DeviceDetailResponseSchema = z.object({
  device: DeviceSummarySchema,
  capabilitySummary: CapabilitySummarySchema,
  activeCase: ActiveCaseSummarySchema.nullable(),
});
export type DeviceDetailResponse = z.infer<typeof DeviceDetailResponseSchema>;

export const AdminDeviceDetailResponseSchema = DeviceDetailResponseSchema.extend({
  device: DeviceSummarySchema.extend({
    ownerUserId: z.string().uuid().nullable(),
  }),
  latestCapabilityReport: z
    .object({
      id: z.string().uuid(),
      boardType: z.string().nullable(),
      firmwareVersion: z.string().nullable(),
      reportedAt: z.string().datetime(),
      rawFacts: z.record(z.string(), z.unknown()),
    })
    .nullable(),
});
export type AdminDeviceDetailResponse = z.infer<typeof AdminDeviceDetailResponseSchema>;

export const CreateProvisioningSessionResponseSchema = z.object({
  id: z.string().uuid(),
  expiresAt: z.string().datetime(),
  expiresInSeconds: z.literal(600),
});
export type CreateProvisioningSessionResponse = z.infer<
  typeof CreateProvisioningSessionResponseSchema
>;

export const RegisterDeviceRequestSchema = z.object({
  hardwareId: z.string().min(1).max(128),
  provisioningSessionId: z.string().uuid(),
  boardType: z.string().min(1).max(64).optional(),
  firmwareVersion: z.string().min(1).max(64).optional(),
  displayName: z.string().min(1).max(255).optional(),
});
export type RegisterDeviceRequest = z.infer<typeof RegisterDeviceRequestSchema>;

export const RegisterDeviceResponseSchema = z.object({
  device: z.object({
    id: z.string().uuid(),
    hardwareId: z.string(),
    boardType: z.string().nullable(),
    firmwareVersion: z.string().nullable(),
    isBound: z.boolean(),
  }),
  credential: z.object({
    id: z.string().uuid(),
    token: z.string(),
  }),
});
export type RegisterDeviceResponse = z.infer<typeof RegisterDeviceResponseSchema>;

export const BindDeviceRequestSchema = z.object({
  provisioningSessionId: z.string().uuid(),
});
export type BindDeviceRequest = z.infer<typeof BindDeviceRequestSchema>;

export const BindDeviceResponseSchema = z.object({
  device: DeviceSummarySchema,
});
export type BindDeviceResponse = z.infer<typeof BindDeviceResponseSchema>;

export const PublicMediaAssetSchema = z.object({
  id: z.string().uuid(),
  url: z.string().url(),
  contentType: z.string(),
  sizeBytes: z.number().int().nonnegative().nullable(),
  checksumSha256: z.string().nullable(),
});
export type PublicMediaAsset = z.infer<typeof PublicMediaAssetSchema>;

export const CaseCompatibilitySummarySchema = z.object({
  supportedBoardTypes: z.array(z.string()),
  requiredCapabilities: z.array(z.string()),
  minimumFirmwareVersion: z.string().nullable(),
});
export type CaseCompatibilitySummary = z.infer<typeof CaseCompatibilitySummarySchema>;

export const PublicCaseSummarySchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  summary: z.string().nullable(),
  images: z.array(PublicMediaAssetSchema),
  currentVersion: z.string().nullable(),
  compatibilitySummary: CaseCompatibilitySummarySchema.nullable(),
  recommendedFirmwareVersion: z.string().nullable(),
  updatedAt: z.string().datetime(),
});
export type PublicCaseSummary = z.infer<typeof PublicCaseSummarySchema>;

export const PublicCaseDetailSchema = PublicCaseSummarySchema.extend({
  description: z.string().nullable(),
});
export type PublicCaseDetail = z.infer<typeof PublicCaseDetailSchema>;

export const PublicCaseListQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type PublicCaseListQuery = z.infer<typeof PublicCaseListQuerySchema>;

export const PublicCaseListResponseSchema = createPaginatedResponseSchema(PublicCaseSummarySchema);
export type PublicCaseListResponse = z.infer<typeof PublicCaseListResponseSchema>;

export const PublicCaseDetailResponseSchema = z.object({
  case: PublicCaseDetailSchema,
});
export type PublicCaseDetailResponse = z.infer<typeof PublicCaseDetailResponseSchema>;

export const AdminCaseVersionSchema = z.object({
  id: z.string().uuid(),
  caseId: z.string().uuid(),
  version: z.string(),
  artifactUrl: z.string().url(),
  artifactStorageKey: z.string(),
  checksumSha256: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  contentType: z.string(),
  supportedBoardTypes: z.array(z.string()),
  requiredCapabilities: z.array(z.string()),
  minimumFirmwareVersion: z.string().nullable(),
  recommendedFirmwareVersion: z.string().nullable(),
  publishedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type AdminCaseVersion = z.infer<typeof AdminCaseVersionSchema>;

export const AdminCaseSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  summary: z.string().nullable(),
  description: z.string().nullable(),
  images: z.array(PublicMediaAssetSchema),
  lifecycleStatus: PublicationLifecycleStatusSchema,
  publishedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  currentVersion: AdminCaseVersionSchema.nullable(),
});
export type AdminCase = z.infer<typeof AdminCaseSchema>;

export const AdminCaseListQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type AdminCaseListQuery = z.infer<typeof AdminCaseListQuerySchema>;

export const AdminCaseListResponseSchema = createPaginatedResponseSchema(AdminCaseSchema);
export type AdminCaseListResponse = z.infer<typeof AdminCaseListResponseSchema>;

export const AdminCaseDetailResponseSchema = z.object({
  case: AdminCaseSchema,
  versions: z.array(AdminCaseVersionSchema),
});
export type AdminCaseDetailResponse = z.infer<typeof AdminCaseDetailResponseSchema>;

export const CreateCaseRequestSchema = z.object({
  slug: z.string().min(1).max(128),
  title: z.string().min(1).max(255),
  summary: z.string().max(512).nullable().optional(),
  description: z.string().nullable().optional(),
  lifecycleStatus: PublicationLifecycleStatusSchema.default('draft'),
  publishedAt: z.string().datetime().nullable().optional(),
});
export type CreateCaseRequest = z.infer<typeof CreateCaseRequestSchema>;

export const UpdateCaseRequestSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  summary: z.string().max(512).nullable().optional(),
  description: z.string().nullable().optional(),
  lifecycleStatus: PublicationLifecycleStatusSchema.optional(),
  publishedAt: z.string().datetime().nullable().optional(),
});
export type UpdateCaseRequest = z.infer<typeof UpdateCaseRequestSchema>;

export const CreateCaseVersionRequestSchema = z.object({
  version: z.string().min(1).max(64),
  artifactUrl: z.string().url(),
  artifactStorageKey: z.string().min(1),
  checksumSha256: z.string().min(1).max(128),
  sizeBytes: z.number().int().nonnegative(),
  contentType: z.string().min(1).max(128),
  supportedBoardTypes: z.array(z.string().min(1).max(64)).min(1),
  requiredCapabilities: z.array(z.string().min(1).max(128)).default([]),
  minimumFirmwareVersion: z.string().min(1).max(64).nullable().optional(),
  recommendedFirmwareVersion: z.string().min(1).max(64).nullable().optional(),
});
export type CreateCaseVersionRequest = z.infer<typeof CreateCaseVersionRequestSchema>;

export const UpdateCaseImagesRequestSchema = z.object({
  images: z.array(
    z.object({
      mediaAssetId: z.string().uuid(),
      sortOrder: z.number().int().optional(),
    }),
  ),
});
export type UpdateCaseImagesRequest = z.infer<typeof UpdateCaseImagesRequestSchema>;

export const AdminCaseResponseSchema = z.object({
  case: AdminCaseSchema,
});
export type AdminCaseResponse = z.infer<typeof AdminCaseResponseSchema>;

export const AdminCaseVersionResponseSchema = z.object({
  version: AdminCaseVersionSchema,
});
export type AdminCaseVersionResponse = z.infer<typeof AdminCaseVersionResponseSchema>;

export const CaseCompatibilityQuerySchema = z.object({
  deviceId: z.string().uuid(),
});
export type CaseCompatibilityQuery = z.infer<typeof CaseCompatibilityQuerySchema>;

export const CaseCompatibilityResponseSchema = z.object({
  compatible: z.boolean(),
  reason: CaseCompatibilityFailureReasonSchema.nullable(),
  message: z.string().nullable(),
  details: z.record(z.string(), z.unknown()).optional(),
  caseVersion: z
    .object({
      id: z.string().uuid(),
      version: z.string(),
      minimumFirmwareVersion: z.string().nullable(),
      recommendedFirmwareVersion: z.string().nullable(),
    })
    .nullable(),
  capabilitySummary: CapabilitySummarySchema.nullable(),
});
export type CaseCompatibilityResponse = z.infer<typeof CaseCompatibilityResponseSchema>;

export const CreateCaseDeploymentRequestSchema = z.object({
  deviceId: z.string().uuid(),
  caseSlug: z.string().min(1).max(128),
});
export type CreateCaseDeploymentRequest = z.infer<typeof CreateCaseDeploymentRequestSchema>;

export const CaseDeploymentSchema = z.object({
  id: z.string().uuid(),
  deviceId: z.string().uuid(),
  caseVersionId: z.string().uuid(),
  status: CaseDeploymentStatusSchema,
  failureReason: CaseCompatibilityFailureReasonSchema.nullable(),
  deviceErrorCode: z.string().nullable(),
  deviceErrorMessage: z.string().nullable(),
  queuedAt: z.string().datetime(),
  finishedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type CaseDeployment = z.infer<typeof CaseDeploymentSchema>;

export const CreateCaseDeploymentResponseSchema = z.object({
  deployment: CaseDeploymentSchema,
});
export type CreateCaseDeploymentResponse = z.infer<typeof CreateCaseDeploymentResponseSchema>;

export const CaseDeploymentListQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type CaseDeploymentListQuery = z.infer<typeof CaseDeploymentListQuerySchema>;

export const CaseDeploymentListResponseSchema = createPaginatedResponseSchema(CaseDeploymentSchema);
export type CaseDeploymentListResponse = z.infer<typeof CaseDeploymentListResponseSchema>;

export const DeviceCaseDeploymentTaskResponseSchema = z.object({
  task: z
    .object({
      deploymentId: z.string().uuid(),
      caseVersionId: z.string().uuid(),
      artifact: z.object({
        downloadUrl: z.string().url(),
        checksumSha256: z.string(),
        sizeBytes: z.number().int().nonnegative(),
        contentType: z.string(),
      }),
    })
    .nullable(),
});
export type DeviceCaseDeploymentTaskResponse = z.infer<
  typeof DeviceCaseDeploymentTaskResponseSchema
>;

export const DeviceCaseDeploymentStatusRequestSchema = z.object({
  status: z.enum(['sent_to_device', 'downloading', 'applying', 'succeeded', 'failed']),
  errorCode: z.string().min(1).max(128).optional(),
  errorMessage: z.string().min(1).max(2048).optional(),
});
export type DeviceCaseDeploymentStatusRequest = z.infer<
  typeof DeviceCaseDeploymentStatusRequestSchema
>;

export const DeviceCaseDeploymentStatusResponseSchema = z.object({
  deployment: CaseDeploymentSchema,
});
export type DeviceCaseDeploymentStatusResponse = z.infer<
  typeof DeviceCaseDeploymentStatusResponseSchema
>;

export const PublicMediaAssetProjectionSchema = z.object({
  id: z.string().uuid(),
  url: z.string().url(),
  contentType: z.string(),
  sizeBytes: z.number().int().nonnegative().nullable(),
});
export type PublicMediaAssetProjection = z.infer<typeof PublicMediaAssetProjectionSchema>;

export const AdminMediaAssetSchema = z.object({
  id: z.string().uuid(),
  storageKey: z.string(),
  url: z.string().url(),
  contentType: z.string(),
  sizeBytes: z.number().int().nonnegative().nullable(),
  checksumSha256: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type AdminMediaAsset = z.infer<typeof AdminMediaAssetSchema>;

export const AdminMediaAssetListQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type AdminMediaAssetListQuery = z.infer<typeof AdminMediaAssetListQuerySchema>;

export const AdminMediaAssetListResponseSchema = createPaginatedResponseSchema(AdminMediaAssetSchema);
export type AdminMediaAssetListResponse = z.infer<typeof AdminMediaAssetListResponseSchema>;

export const CreateMediaAssetRequestSchema = z.object({
  storageKey: z.string().min(1),
  url: z.string().url(),
  contentType: z.string().min(1).max(128),
  sizeBytes: z.number().int().nonnegative().nullable().optional(),
  checksumSha256: z.string().min(1).max(128).nullable().optional(),
});
export type CreateMediaAssetRequest = z.infer<typeof CreateMediaAssetRequestSchema>;

export const CreateLocalMediaAssetRequestSchema = z.object({
  storageKey: z.string().min(1),
  contentType: z.string().min(1).max(128),
  sizeBytes: z.number().int().nonnegative().nullable().optional(),
  checksumSha256: z.string().min(1).max(128).nullable().optional(),
});
export type CreateLocalMediaAssetRequest = z.infer<
  typeof CreateLocalMediaAssetRequestSchema
>;

export const AdminMediaAssetResponseSchema = z.object({
  asset: AdminMediaAssetSchema,
});
export type AdminMediaAssetResponse = z.infer<typeof AdminMediaAssetResponseSchema>;

export const RecommendationCtaSchema = z.object({
  type: RecommendationCtaTypeSchema,
  value: z.string(),
});
export type RecommendationCta = z.infer<typeof RecommendationCtaSchema>;

export const PublicMallRecommendationSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  image: PublicMediaAssetProjectionSchema.nullable(),
  cta: RecommendationCtaSchema,
  sortOrder: z.number().int(),
  publishedAt: z.string().datetime().nullable(),
  updatedAt: z.string().datetime(),
});
export type PublicMallRecommendation = z.infer<typeof PublicMallRecommendationSchema>;

export const PublicMallRecommendationListQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type PublicMallRecommendationListQuery = z.infer<
  typeof PublicMallRecommendationListQuerySchema
>;

export const PublicMallRecommendationListResponseSchema = createPaginatedResponseSchema(
  PublicMallRecommendationSchema,
);
export type PublicMallRecommendationListResponse = z.infer<
  typeof PublicMallRecommendationListResponseSchema
>;

export const PublicMallRecommendationDetailResponseSchema = z.object({
  recommendation: PublicMallRecommendationSchema,
});
export type PublicMallRecommendationDetailResponse = z.infer<
  typeof PublicMallRecommendationDetailResponseSchema
>;

export const AdminMallRecommendationSchema = PublicMallRecommendationSchema.extend({
  lifecycleStatus: PublicationLifecycleStatusSchema,
  imageMediaAssetId: z.string().uuid().nullable(),
  createdAt: z.string().datetime(),
});
export type AdminMallRecommendation = z.infer<typeof AdminMallRecommendationSchema>;

export const AdminMallRecommendationListQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type AdminMallRecommendationListQuery = z.infer<
  typeof AdminMallRecommendationListQuerySchema
>;

export const AdminMallRecommendationListResponseSchema = createPaginatedResponseSchema(
  AdminMallRecommendationSchema,
);
export type AdminMallRecommendationListResponse = z.infer<
  typeof AdminMallRecommendationListResponseSchema
>;

export const CreateMallRecommendationRequestSchema = z.object({
  slug: z.string().min(1).max(128),
  title: z.string().min(1).max(255),
  description: z.string().max(4096).nullable().optional(),
  imageMediaAssetId: z.string().uuid().nullable().optional(),
  sortOrder: z.number().int().optional(),
  lifecycleStatus: PublicationLifecycleStatusSchema.default('draft'),
  ctaType: RecommendationCtaTypeSchema,
  ctaValue: z.string().min(1).max(2048),
  publishedAt: z.string().datetime().nullable().optional(),
});
export type CreateMallRecommendationRequest = z.infer<
  typeof CreateMallRecommendationRequestSchema
>;

export const UpdateMallRecommendationRequestSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  description: z.string().max(4096).nullable().optional(),
  imageMediaAssetId: z.string().uuid().nullable().optional(),
  sortOrder: z.number().int().optional(),
  lifecycleStatus: PublicationLifecycleStatusSchema.optional(),
  ctaType: RecommendationCtaTypeSchema.optional(),
  ctaValue: z.string().min(1).max(2048).optional(),
  publishedAt: z.string().datetime().nullable().optional(),
});
export type UpdateMallRecommendationRequest = z.infer<
  typeof UpdateMallRecommendationRequestSchema
>;

export const AdminMallRecommendationResponseSchema = z.object({
  recommendation: AdminMallRecommendationSchema,
});
export type AdminMallRecommendationResponse = z.infer<
  typeof AdminMallRecommendationResponseSchema
>;

export const FirmwareReleaseSchema = z.object({
  id: z.string().uuid(),
  version: z.string(),
  boardType: z.string(),
  releaseChannel: z.string(),
  lifecycleStatus: PublicationLifecycleStatusSchema,
  artifactUrl: z.string().url(),
  checksumSha256: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  releaseNotes: z.string().nullable(),
  publishedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type FirmwareRelease = z.infer<typeof FirmwareReleaseSchema>;

export const FirmwareReleaseListQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type FirmwareReleaseListQuery = z.infer<typeof FirmwareReleaseListQuerySchema>;

export const FirmwareReleaseListResponseSchema = createPaginatedResponseSchema(FirmwareReleaseSchema);
export type FirmwareReleaseListResponse = z.infer<typeof FirmwareReleaseListResponseSchema>;

export const CreateFirmwareReleaseRequestSchema = z.object({
  version: z.string().min(1).max(64),
  boardType: z.string().min(1).max(64),
  releaseChannel: z.string().min(1).max(32).default('stable'),
  artifactUrl: z.string().url(),
  artifactStorageKey: z.string().min(1),
  checksumSha256: z.string().min(1).max(128),
  sizeBytes: z.number().int().nonnegative(),
  releaseNotes: z.string().max(4096).nullable().optional(),
});
export type CreateFirmwareReleaseRequest = z.infer<
  typeof CreateFirmwareReleaseRequestSchema
>;

export const UpdateFirmwareReleaseStatusRequestSchema = z.object({
  lifecycleStatus: z.enum(['disabled', 'archived']),
});
export type UpdateFirmwareReleaseStatusRequest = z.infer<
  typeof UpdateFirmwareReleaseStatusRequestSchema
>;

export const RollbackFirmwareReleaseRequestSchema = z.object({
  targetReleaseId: z.string().uuid(),
});
export type RollbackFirmwareReleaseRequest = z.infer<
  typeof RollbackFirmwareReleaseRequestSchema
>;

export const FirmwareReleaseResponseSchema = z.object({
  release: FirmwareReleaseSchema,
});
export type FirmwareReleaseResponse = z.infer<typeof FirmwareReleaseResponseSchema>;

export const DeviceOtaTaskResponseSchema = z.object({
  task: z
    .object({
      firmwareReleaseId: z.string().uuid(),
      version: z.string(),
      boardType: z.string(),
      releaseChannel: z.string(),
      artifact: z.object({
        downloadUrl: z.string().url(),
        checksumSha256: z.string(),
        sizeBytes: z.number().int().nonnegative(),
        contentType: z.string().default('application/octet-stream'),
      }),
    })
    .nullable(),
});
export type DeviceOtaTaskResponse = z.infer<typeof DeviceOtaTaskResponseSchema>;

export const DeviceOtaResultRequestSchema = z.object({
  firmwareReleaseId: z.string().uuid().optional(),
  fromVersion: z.string().min(1).max(64).optional(),
  targetVersion: z.string().min(1).max(64).optional(),
  boardType: z.string().min(1).max(64).optional(),
  status: z.enum(['started', 'success', 'download_failed', 'sha_mismatch', 'failed']),
  bytesWritten: z.number().int().nonnegative().optional(),
  errorCode: z.string().min(1).max(128).optional(),
  errorMessage: z.string().min(1).max(2048).optional(),
});
export type DeviceOtaResultRequest = z.infer<typeof DeviceOtaResultRequestSchema>;

export const DeviceOtaResultResponseSchema = z.object({
  accepted: z.literal(true),
});
export type DeviceOtaResultResponse = z.infer<typeof DeviceOtaResultResponseSchema>;

export const FirmwareOtaAttemptSchema = z.object({
  id: z.string().uuid(),
  deviceId: z.string().uuid(),
  firmwareReleaseId: z.string().uuid().nullable(),
  fromVersion: z.string().nullable(),
  targetVersion: z.string().nullable(),
  boardType: z.string().nullable(),
  status: z.enum(['started', 'success', 'download_failed', 'sha_mismatch', 'failed']),
  bytesWritten: z.number().int().nonnegative().nullable(),
  errorCode: z.string().nullable(),
  errorMessage: z.string().nullable(),
  requestId: z.string().nullable(),
  reportedAt: z.string().datetime(),
});
export type FirmwareOtaAttempt = z.infer<typeof FirmwareOtaAttemptSchema>;

export const FirmwareOtaAttemptListQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  deviceId: z.string().uuid().optional(),
  firmwareReleaseId: z.string().uuid().optional(),
  status: FirmwareOtaAttemptSchema.shape.status.optional(),
});
export type FirmwareOtaAttemptListQuery = z.infer<
  typeof FirmwareOtaAttemptListQuerySchema
>;

export const FirmwareOtaAttemptListResponseSchema = createPaginatedResponseSchema(
  FirmwareOtaAttemptSchema,
);
export type FirmwareOtaAttemptListResponse = z.infer<
  typeof FirmwareOtaAttemptListResponseSchema
>;

export const AuditLogSchema = z.object({
  id: z.string().uuid(),
  actorUserId: z.string().uuid().nullable(),
  authingSubject: z.string().nullable(),
  permission: z.string().nullable(),
  action: z.string(),
  targetType: z.string(),
  targetId: z.string().nullable(),
  before: z.unknown().nullable(),
  after: z.unknown().nullable(),
  requestId: z.string().nullable(),
  createdAt: z.string().datetime(),
});
export type AuditLog = z.infer<typeof AuditLogSchema>;

export const AuditLogListQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  actorUserId: z.string().uuid().optional(),
  authingSubject: z.string().min(1).max(255).optional(),
  permission: z.string().min(1).max(64).optional(),
  action: z.string().min(1).max(128).optional(),
  targetType: z.string().min(1).max(64).optional(),
  targetId: z.string().min(1).max(128).optional(),
  createdFrom: z.string().datetime().optional(),
  createdTo: z.string().datetime().optional(),
});
export type AuditLogListQuery = z.infer<typeof AuditLogListQuerySchema>;

export const AuditLogListResponseSchema = createPaginatedResponseSchema(AuditLogSchema);
export type AuditLogListResponse = z.infer<typeof AuditLogListResponseSchema>;
