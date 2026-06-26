import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
} from '@asteasolutions/zod-to-openapi';
import { z } from './zod';
import {
  AdminAuthMeResponseSchema,
  AdminDeviceDetailResponseSchema,
  AdminMallRecommendationListQuerySchema,
  AdminMallRecommendationListResponseSchema,
  AdminMallRecommendationResponseSchema,
  ApiErrorSchema,
  AuditLogListQuerySchema,
  AuditLogListResponseSchema,
  AuditLogSchema,
  AuthMeResponseSchema,
  BindDeviceRequestSchema,
  BindDeviceResponseSchema,
  CapabilityRegistryResponseSchema,
  CapabilitySummarySchema,
  CaseCompatibilityQuerySchema,
  CaseCompatibilityResponseSchema,
  CaseDeploymentListQuerySchema,
  CaseDeploymentListResponseSchema,
  CaseDeploymentSchema,
  CreateProvisioningSessionResponseSchema,
  CreateCaseDeploymentRequestSchema,
  CreateCaseDeploymentResponseSchema,
  CreateFirmwareReleaseRequestSchema,
  CreateMallRecommendationRequestSchema,
  DeviceCaseDeploymentStatusRequestSchema,
  DeviceCaseDeploymentStatusResponseSchema,
  DeviceCaseDeploymentTaskResponseSchema,
  DeviceCapabilityReportRequestSchema,
  DeviceCapabilityReportResponseSchema,
  DeviceDetailResponseSchema,
  DeviceOtaTaskResponseSchema,
  DeviceListResponseSchema,
  FirmwareReleaseListQuerySchema,
  FirmwareReleaseListResponseSchema,
  FirmwareReleaseResponseSchema,
  FirmwareReleaseSchema,
  PageInfoSchema,
  PublicCaseDetailResponseSchema,
  PublicCaseListQuerySchema,
  PublicCaseListResponseSchema,
  PublicCaseSummarySchema,
  PublicMallRecommendationDetailResponseSchema,
  PublicMallRecommendationListQuerySchema,
  PublicMallRecommendationListResponseSchema,
  PublicMallRecommendationSchema,
  RegisterDeviceRequestSchema,
  RegisterDeviceResponseSchema,
  UpdateMallRecommendationRequestSchema,
} from './http';
import {
  AdminPermissionSchema,
  ApiErrorCodeSchema,
  CaseCompatibilityFailureReasonSchema,
  CaseDeploymentStatusSchema,
  PublicationLifecycleStatusSchema,
  RecommendationCtaTypeSchema,
} from './enums';

export const registry = new OpenAPIRegistry();

registry.register('ApiError', ApiErrorSchema);
registry.register('PageInfo', PageInfoSchema);
registry.register('AuthMeResponse', AuthMeResponseSchema);
registry.register('AdminAuthMeResponse', AdminAuthMeResponseSchema);
registry.register('PublicMallRecommendation', PublicMallRecommendationSchema);
registry.register('PublicMallRecommendationListQuery', PublicMallRecommendationListQuerySchema);
registry.register('PublicMallRecommendationListResponse', PublicMallRecommendationListResponseSchema);
registry.register('PublicMallRecommendationDetailResponse', PublicMallRecommendationDetailResponseSchema);
registry.register('AdminMallRecommendationListQuery', AdminMallRecommendationListQuerySchema);
registry.register('AdminMallRecommendationListResponse', AdminMallRecommendationListResponseSchema);
registry.register('AdminMallRecommendationResponse', AdminMallRecommendationResponseSchema);
registry.register('AuditLog', AuditLogSchema);
registry.register('AuditLogListQuery', AuditLogListQuerySchema);
registry.register('AuditLogListResponse', AuditLogListResponseSchema);
registry.register('CreateMallRecommendationRequest', CreateMallRecommendationRequestSchema);
registry.register('UpdateMallRecommendationRequest', UpdateMallRecommendationRequestSchema);
registry.register('FirmwareRelease', FirmwareReleaseSchema);
registry.register('FirmwareReleaseListQuery', FirmwareReleaseListQuerySchema);
registry.register('FirmwareReleaseListResponse', FirmwareReleaseListResponseSchema);
registry.register('CreateFirmwareReleaseRequest', CreateFirmwareReleaseRequestSchema);
registry.register('FirmwareReleaseResponse', FirmwareReleaseResponseSchema);
registry.register('DeviceOtaTaskResponse', DeviceOtaTaskResponseSchema);
registry.register('DeviceListResponse', DeviceListResponseSchema);
registry.register('CapabilityRegistryResponse', CapabilityRegistryResponseSchema);
registry.register('CapabilitySummary', CapabilitySummarySchema);
registry.register('CaseCompatibilityQuery', CaseCompatibilityQuerySchema);
registry.register('CaseCompatibilityResponse', CaseCompatibilityResponseSchema);
registry.register('CaseDeployment', CaseDeploymentSchema);
registry.register('CreateCaseDeploymentRequest', CreateCaseDeploymentRequestSchema);
registry.register('CreateCaseDeploymentResponse', CreateCaseDeploymentResponseSchema);
registry.register('CaseDeploymentListQuery', CaseDeploymentListQuerySchema);
registry.register('CaseDeploymentListResponse', CaseDeploymentListResponseSchema);
registry.register('DeviceCaseDeploymentTaskResponse', DeviceCaseDeploymentTaskResponseSchema);
registry.register('DeviceCaseDeploymentStatusRequest', DeviceCaseDeploymentStatusRequestSchema);
registry.register('DeviceCaseDeploymentStatusResponse', DeviceCaseDeploymentStatusResponseSchema);
registry.register('DeviceCapabilityReportRequest', DeviceCapabilityReportRequestSchema);
registry.register('DeviceCapabilityReportResponse', DeviceCapabilityReportResponseSchema);
registry.register('DeviceDetailResponse', DeviceDetailResponseSchema);
registry.register('AdminDeviceDetailResponse', AdminDeviceDetailResponseSchema);
registry.register('PublicCaseSummary', PublicCaseSummarySchema);
registry.register('PublicCaseListQuery', PublicCaseListQuerySchema);
registry.register('PublicCaseListResponse', PublicCaseListResponseSchema);
registry.register('PublicCaseDetailResponse', PublicCaseDetailResponseSchema);
registry.register('CreateProvisioningSessionResponse', CreateProvisioningSessionResponseSchema);
registry.register('RegisterDeviceRequest', RegisterDeviceRequestSchema);
registry.register('RegisterDeviceResponse', RegisterDeviceResponseSchema);
registry.register('BindDeviceRequest', BindDeviceRequestSchema);
registry.register('BindDeviceResponse', BindDeviceResponseSchema);
registry.register('AdminPermission', AdminPermissionSchema);
registry.register('ApiErrorCode', ApiErrorCodeSchema);
registry.register('PublicationLifecycleStatus', PublicationLifecycleStatusSchema);
registry.register('RecommendationCtaType', RecommendationCtaTypeSchema);
registry.register('CaseDeploymentStatus', CaseDeploymentStatusSchema);
registry.register('CaseCompatibilityFailureReason', CaseCompatibilityFailureReasonSchema);

registry.registerPath({
  method: 'get',
  path: '/health',
  responses: {
    200: {
      description: 'Service health',
      content: {
        'application/json': {
          schema: z.object({
            ok: z.literal(true),
            service: z.literal('esplink-api'),
          }),
        },
      },
    },
  },
});

const EmptyPageSchema = z.object({
  items: z.array(z.unknown()),
  pageInfo: PageInfoSchema,
});

const UnauthorizedResponse = {
  description: 'Unauthorized',
  content: {
    'application/json': {
      schema: ApiErrorSchema,
    },
  },
};

const EmptyPageResponse = {
  description: 'Cursor paginated list',
  content: {
    'application/json': {
      schema: EmptyPageSchema,
    },
  },
};

const ConflictResponse = {
  description: 'Conflict',
  content: {
    'application/json': {
      schema: ApiErrorSchema,
    },
  },
};

const ValidationFailedResponse = {
  description: 'Validation failed',
  content: {
    'application/json': {
      schema: ApiErrorSchema,
    },
  },
};

registry.registerPath({
  method: 'get',
  path: '/api/auth/me',
  responses: {
    200: {
      description: 'Current authenticated user principal',
      content: {
        'application/json': {
          schema: AuthMeResponseSchema,
        },
      },
    },
    401: UnauthorizedResponse,
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/admin/auth/me',
  responses: {
    200: {
      description: 'Current authenticated admin principal and granted permissions',
      content: {
        'application/json': {
          schema: AdminAuthMeResponseSchema,
        },
      },
    },
    401: UnauthorizedResponse,
  },
});

for (const path of ['/api/capabilities/registry']) {
  registry.registerPath({
    method: 'get',
    path,
    responses: {
      200: path.endsWith('/registry')
        ? {
            description: 'Capability registry',
            content: {
              'application/json': {
                schema: CapabilityRegistryResponseSchema,
              },
            },
          }
        : EmptyPageResponse,
    },
  });
}

registry.registerPath({
  method: 'get',
  path: '/api/mall-recommendations',
  request: {
    query: PublicMallRecommendationListQuerySchema,
  },
  responses: {
    200: {
      description: 'Published mall recommendations',
      content: {
        'application/json': {
          schema: PublicMallRecommendationListResponseSchema,
        },
      },
    },
    400: ValidationFailedResponse,
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/mall-recommendations/{slug}',
  responses: {
    200: {
      description: 'Published mall recommendation detail',
      content: {
        'application/json': {
          schema: PublicMallRecommendationDetailResponseSchema,
        },
      },
    },
    404: {
      description: 'Published mall recommendation not found',
      content: {
        'application/json': {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/cases',
  request: {
    query: PublicCaseListQuerySchema,
  },
  responses: {
    200: {
      description: 'Published cases',
      content: {
        'application/json': {
          schema: PublicCaseListResponseSchema,
        },
      },
    },
    400: ValidationFailedResponse,
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/cases/{slug}',
  responses: {
    200: {
      description: 'Published case detail projection',
      content: {
        'application/json': {
          schema: PublicCaseDetailResponseSchema,
        },
      },
    },
    404: {
      description: 'Published case not found',
      content: {
        'application/json': {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/cases/{slug}/compatibility',
  request: {
    query: CaseCompatibilityQuerySchema,
  },
  responses: {
    200: {
      description: 'Device-specific compatibility for an owned device and published case',
      content: {
        'application/json': {
          schema: CaseCompatibilityResponseSchema,
        },
      },
    },
    400: ValidationFailedResponse,
    401: UnauthorizedResponse,
  },
});

for (const path of ['/api/devices', '/api/admin/devices']) {
  registry.registerPath({
    method: 'get',
    path,
    responses: {
      200: {
        description: 'Device list',
        content: {
          'application/json': {
            schema: DeviceListResponseSchema,
          },
        },
      },
      401: UnauthorizedResponse,
    },
  });
}

registry.registerPath({
  method: 'get',
  path: '/api/devices/{id}',
  responses: {
    200: {
      description: 'Owned device detail with backend-normalized capability summary',
      content: {
        'application/json': {
          schema: DeviceDetailResponseSchema,
        },
      },
    },
    401: UnauthorizedResponse,
    404: {
      description: 'Device not found or not owned',
      content: {
        'application/json': {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/admin/devices/{id}',
  responses: {
    200: {
      description: 'Admin device detail with latest capability report summary',
      content: {
        'application/json': {
          schema: AdminDeviceDetailResponseSchema,
        },
      },
    },
    401: UnauthorizedResponse,
    403: {
      description: 'Forbidden',
      content: {
        'application/json': {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: 'Device not found',
      content: {
        'application/json': {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

for (const path of [
  '/api/users',
  '/api/admin/users',
  '/api/admin/cases',
  '/api/admin/case-deployments',
  '/api/admin/media-assets',
]) {
  registry.registerPath({
    method: 'get',
    path,
    responses: {
      200: EmptyPageResponse,
      401: UnauthorizedResponse,
    },
  });
}

registry.registerPath({
  method: 'get',
  path: '/api/case-deployments',
  request: {
    query: CaseDeploymentListQuerySchema,
  },
  responses: {
    200: {
      description: 'Current user case deployments',
      content: {
        'application/json': {
          schema: CaseDeploymentListResponseSchema,
        },
      },
    },
    400: ValidationFailedResponse,
    401: UnauthorizedResponse,
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/admin/audit/logs',
  request: {
    query: AuditLogListQuerySchema,
  },
  responses: {
    200: {
      description: 'Admin audit logs',
      content: {
        'application/json': {
          schema: AuditLogListResponseSchema,
        },
      },
    },
    400: ValidationFailedResponse,
    401: UnauthorizedResponse,
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/admin/ota/releases',
  request: {
    query: FirmwareReleaseListQuerySchema,
  },
  responses: {
    200: {
      description: 'Admin firmware release list',
      content: {
        'application/json': {
          schema: FirmwareReleaseListResponseSchema,
        },
      },
    },
    400: ValidationFailedResponse,
    401: UnauthorizedResponse,
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/admin/ota/releases',
  request: {
    body: {
      content: {
        'application/json': {
          schema: CreateFirmwareReleaseRequestSchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Created firmware release',
      content: {
        'application/json': {
          schema: FirmwareReleaseResponseSchema,
        },
      },
    },
    400: ValidationFailedResponse,
    401: UnauthorizedResponse,
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/admin/ota/releases/{id}/publish',
  responses: {
    200: {
      description: 'Published firmware release',
      content: {
        'application/json': {
          schema: FirmwareReleaseResponseSchema,
        },
      },
    },
    401: UnauthorizedResponse,
    404: {
      description: 'Firmware release not found',
      content: {
        'application/json': {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/admin/mall-recommendations',
  request: {
    query: AdminMallRecommendationListQuerySchema,
  },
  responses: {
    200: {
      description: 'Admin mall recommendation list',
      content: {
        'application/json': {
          schema: AdminMallRecommendationListResponseSchema,
        },
      },
    },
    401: UnauthorizedResponse,
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/admin/mall-recommendations',
  request: {
    body: {
      content: {
        'application/json': {
          schema: CreateMallRecommendationRequestSchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Created mall recommendation',
      content: {
        'application/json': {
          schema: AdminMallRecommendationResponseSchema,
        },
      },
    },
    400: ValidationFailedResponse,
    401: UnauthorizedResponse,
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/admin/mall-recommendations/{slug}',
  request: {
    body: {
      content: {
        'application/json': {
          schema: UpdateMallRecommendationRequestSchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Updated mall recommendation',
      content: {
        'application/json': {
          schema: AdminMallRecommendationResponseSchema,
        },
      },
    },
    400: ValidationFailedResponse,
    401: UnauthorizedResponse,
    404: {
      description: 'Mall recommendation not found',
      content: {
        'application/json': {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/provisioning/sessions',
  responses: {
    201: {
      description: 'Created provisioning session',
      content: {
        'application/json': {
          schema: CreateProvisioningSessionResponseSchema,
        },
      },
    },
    401: UnauthorizedResponse,
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/device/registrations',
  request: {
    body: {
      content: {
        'application/json': {
          schema: RegisterDeviceRequestSchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Registered device and issued credential',
      content: {
        'application/json': {
          schema: RegisterDeviceResponseSchema,
        },
      },
    },
    400: ValidationFailedResponse,
    401: UnauthorizedResponse,
    409: ConflictResponse,
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/devices/bind',
  request: {
    body: {
      content: {
        'application/json': {
          schema: BindDeviceRequestSchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Bound device',
      content: {
        'application/json': {
          schema: BindDeviceResponseSchema,
        },
      },
    },
    400: ValidationFailedResponse,
    401: UnauthorizedResponse,
    409: ConflictResponse,
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/device/capabilities/report',
  request: {
    body: {
      content: {
        'application/json': {
          schema: DeviceCapabilityReportRequestSchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Recorded the current device capability facts',
      content: {
        'application/json': {
          schema: DeviceCapabilityReportResponseSchema,
        },
      },
    },
    400: ValidationFailedResponse,
    401: UnauthorizedResponse,
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/case-deployments',
  request: {
    body: {
      content: {
        'application/json': {
          schema: CreateCaseDeploymentRequestSchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Created case deployment',
      content: {
        'application/json': {
          schema: CreateCaseDeploymentResponseSchema,
        },
      },
    },
    400: ValidationFailedResponse,
    401: UnauthorizedResponse,
    409: ConflictResponse,
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/device/case-deployments/{id}/status',
  request: {
    body: {
      content: {
        'application/json': {
          schema: DeviceCaseDeploymentStatusRequestSchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Updated device deployment status',
      content: {
        'application/json': {
          schema: DeviceCaseDeploymentStatusResponseSchema,
        },
      },
    },
    400: ValidationFailedResponse,
    401: UnauthorizedResponse,
    404: {
      description: 'Deployment not found for device',
      content: {
        'application/json': {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/device/case-deployments/tasks/current',
  responses: {
    200: {
      description: 'Current device case deployment task',
      content: {
        'application/json': {
          schema: DeviceCaseDeploymentTaskResponseSchema,
        },
      },
    },
    401: UnauthorizedResponse,
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/device/ota/tasks/current',
  responses: {
    200: {
      description: 'Current device OTA task',
      content: {
        'application/json': {
          schema: DeviceOtaTaskResponseSchema,
        },
      },
    },
    401: UnauthorizedResponse,
  },
});

export function createOpenApiDocument() {
  const generator = new OpenApiGeneratorV31(registry.definitions);

  return generator.generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'EspLink API',
      version: '0.1.0',
    },
    servers: [{ url: '/' }],
  });
}
