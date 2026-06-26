import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
  extendZodWithOpenApi,
} from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import {
  AdminAuthMeResponseSchema,
  ApiErrorSchema,
  AuthMeResponseSchema,
  PageInfoSchema,
} from './http';
import {
  AdminPermissionSchema,
  ApiErrorCodeSchema,
  CaseCompatibilityFailureReasonSchema,
  CaseDeploymentStatusSchema,
  PublicationLifecycleStatusSchema,
  RecommendationCtaTypeSchema,
} from './enums';

extendZodWithOpenApi(z);

export const registry = new OpenAPIRegistry();

registry.register('ApiError', ApiErrorSchema);
registry.register('PageInfo', PageInfoSchema);
registry.register('AuthMeResponse', AuthMeResponseSchema);
registry.register('AdminAuthMeResponse', AdminAuthMeResponseSchema);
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

for (const path of [
  '/api/cases',
  '/api/mall-recommendations',
  '/api/capabilities/registry',
]) {
  registry.registerPath({
    method: 'get',
    path,
    responses: {
      200: path.endsWith('/registry')
        ? {
            description: 'Capability registry',
            content: {
              'application/json': {
                schema: z.object({ capabilities: z.array(z.unknown()) }),
              },
            },
          }
        : EmptyPageResponse,
    },
  });
}

for (const path of [
  '/api/users',
  '/api/devices',
  '/api/case-deployments',
  '/api/admin/users',
  '/api/admin/devices',
  '/api/admin/cases',
  '/api/admin/case-deployments',
  '/api/admin/mall-recommendations',
  '/api/admin/media-assets',
  '/api/admin/ota/releases',
  '/api/admin/audit/logs',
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

for (const path of [
  '/api/provisioning/sessions',
  '/api/case-deployments',
  '/api/device/case-deployments/{id}/status',
]) {
  registry.registerPath({
    method: 'post',
    path,
    responses: {
      201: {
        description: 'Created',
        content: {
          'application/json': {
            schema: z.record(z.unknown()),
          },
        },
      },
      202: {
        description: 'Accepted',
        content: {
          'application/json': {
            schema: z.record(z.unknown()),
          },
        },
      },
      401: UnauthorizedResponse,
    },
  });
}

for (const path of ['/api/device/ota/tasks/current', '/api/device/case-deployments/tasks/current']) {
  registry.registerPath({
    method: 'get',
    path,
    responses: {
      200: {
        description: 'Current device task',
        content: {
          'application/json': {
            schema: z.object({ task: z.unknown().nullable() }),
          },
        },
      },
      401: UnauthorizedResponse,
    },
  });
}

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
