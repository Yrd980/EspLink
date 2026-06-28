import { serve } from '@hono/node-server';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { Hono } from 'hono';
import { WebSocketServer } from 'ws';
import { env } from './env';
import { createOpenApiDocument } from './contracts/openapi';
import { ApiError, jsonApiError } from './lib/api-error';
import { corsCredentials, resolveCorsOrigin } from './lib/cors';
import { requestId } from './lib/request-id';
import {
  requireAdminPermission,
  requireDevicePrincipal,
  requireUserPrincipal,
} from './lib/auth-guards';
import type { AppVariables } from './lib/principals';
import { healthRoutes } from './modules/health/routes';
import { authRoutes } from './modules/auth/routes';
import { userRoutes } from './modules/users/routes';
import {
  adminDeviceRoutes,
  deviceRegistrationRoutes,
  deviceRoutes,
} from './modules/devices/routes';
import { provisioningRoutes } from './modules/provisioning/routes';
import {
  deviceCapabilityRoutes,
  publicCapabilityRoutes,
} from './modules/capabilities/routes';
import { adminCaseRoutes, publicCaseRoutes } from './modules/cases/routes';
import {
  adminCaseDeploymentRoutes,
  caseDeploymentRoutes,
  deviceCaseDeploymentRoutes,
} from './modules/case-deployments/routes';
import {
  adminMallRecommendationRoutes,
  publicMallRecommendationRoutes,
} from './modules/mall-recommendations/routes';
import { mediaAssetRoutes } from './modules/media-assets/routes';
import { adminOtaRoutes, deviceOtaRoutes, otaRoutes } from './modules/ota/routes';
import { auditRoutes } from './modules/audit/routes';
import { adminAuthRoutes } from './modules/admin-auth/routes';
import { artifactRoutes } from './modules/artifact-storage/routes';
import { deviceWsRoutes } from './modules/device-ws/routes';

export const app = new Hono<{ Variables: AppVariables }>();

app.use('*', requestId);
app.use('*', logger());
app.use(
  '*',
  cors({
    origin: resolveCorsOrigin,
    credentials: corsCredentials,
  }),
);

app.onError((err, c) => {
  if (err instanceof ApiError) {
    return jsonApiError(c, err);
  }

  console.error(err);

  return c.json(
    {
      code: 'internal_error',
      message: 'Unexpected server error',
      requestId: c.get('requestId') ?? 'unknown',
    },
    500,
  );
});

app.notFound((c) =>
  c.json(
    {
      code: 'not_found',
      message: 'Route not found',
      requestId: c.get('requestId') ?? 'unknown',
    },
    404,
  ),
);

app.route('/health', healthRoutes);
app.get('/openapi.json', (c) => c.json(createOpenApiDocument()));
app.route('/artifacts', artifactRoutes);

const api = new Hono<{ Variables: AppVariables }>();
api.route('/auth', authRoutes);
api.use('/users/*', requireUserPrincipal);
api.route('/users', userRoutes);
api.use('/devices/*', requireUserPrincipal);
api.route('/devices', deviceRoutes);
api.use('/provisioning/*', requireUserPrincipal);
api.route('/provisioning', provisioningRoutes);
api.route('/capabilities', publicCapabilityRoutes);
api.route('/cases', publicCaseRoutes);
api.use('/case-deployments/*', requireUserPrincipal);
api.route('/case-deployments', caseDeploymentRoutes);
api.route('/mall-recommendations', publicMallRecommendationRoutes);
api.route('/ota', otaRoutes);

const deviceApi = new Hono<{ Variables: AppVariables }>();
deviceApi.route('/', deviceRegistrationRoutes);
deviceApi.use('*', requireDevicePrincipal);
deviceApi.route('/ota', deviceOtaRoutes);
deviceApi.route('/case-deployments', deviceCaseDeploymentRoutes);
deviceApi.route('/capabilities', deviceCapabilityRoutes);

const admin = new Hono<{ Variables: AppVariables }>();
admin.route('/auth', adminAuthRoutes);
admin.use('/users', requireAdminPermission('users:read'));
admin.use('/users/*', requireAdminPermission('users:read'));
admin.route('/users', userRoutes);
admin.use('/devices', async (c, next) => {
  const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(c.req.method);
  return requireAdminPermission(isMutating ? 'devices:manage' : 'devices:read')(c, next);
});
admin.use('/devices/*', async (c, next) => {
  const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(c.req.method);
  return requireAdminPermission(isMutating ? 'devices:manage' : 'devices:read')(c, next);
});
admin.route('/devices', adminDeviceRoutes);
admin.use('/cases', requireAdminPermission('cases:manage'));
admin.use('/cases/*', requireAdminPermission('cases:manage'));
admin.route('/cases', adminCaseRoutes);
admin.use('/case-deployments', requireAdminPermission('cases:manage'));
admin.use('/case-deployments/*', requireAdminPermission('cases:manage'));
admin.route('/case-deployments', adminCaseDeploymentRoutes);
admin.use('/mall-recommendations', requireAdminPermission('recommendations:manage'));
admin.use('/mall-recommendations/*', requireAdminPermission('recommendations:manage'));
admin.route('/mall-recommendations', adminMallRecommendationRoutes);
admin.use('/media-assets', requireAdminPermission('cases:manage'));
admin.use('/media-assets/*', requireAdminPermission('cases:manage'));
admin.route('/media-assets', mediaAssetRoutes);
admin.use('/ota', requireAdminPermission('ota:manage'));
admin.use('/ota/*', requireAdminPermission('ota:manage'));
admin.route('/ota', adminOtaRoutes);
admin.use('/audit/*', requireAdminPermission('audit:read'));
admin.route('/audit', auditRoutes);

app.route('/api/admin', admin);
app.route('/api/device', deviceApi);
app.route('/api', api);
app.route('/ws', deviceWsRoutes);

if (import.meta.main) {
  const webSocketServer = new WebSocketServer({ noServer: true });

  serve(
    {
      fetch: app.fetch,
      port: env.PORT,
      websocket: { server: webSocketServer },
    },
    () => {
      console.log(`[Server] EspLink Hono API listening on ${env.PORT}`);
    },
  );
}
