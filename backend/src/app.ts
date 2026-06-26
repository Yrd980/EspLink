import { serve } from '@hono/node-server';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { Hono } from 'hono';
import { env } from './env';
import { createOpenApiDocument } from './contracts/openapi';
import { ApiError, jsonApiError } from './lib/api-error';
import { requestId } from './lib/request-id';
import {
  requireAdminPrincipal,
  requireDevicePrincipal,
  requireUserPrincipal,
} from './lib/auth-guards';
import { healthRoutes } from './modules/health/routes';
import { authRoutes } from './modules/auth/routes';
import { userRoutes } from './modules/users/routes';
import { deviceRoutes } from './modules/devices/routes';
import { provisioningRoutes } from './modules/provisioning/routes';
import { capabilityRoutes } from './modules/capabilities/routes';
import { caseRoutes } from './modules/cases/routes';
import {
  caseDeploymentRoutes,
  deviceCaseDeploymentRoutes,
} from './modules/case-deployments/routes';
import { mallRecommendationRoutes } from './modules/mall-recommendations/routes';
import { mediaAssetRoutes } from './modules/media-assets/routes';
import { adminOtaRoutes, deviceOtaRoutes, otaRoutes } from './modules/ota/routes';
import { auditRoutes } from './modules/audit/routes';
import { adminAuthRoutes } from './modules/admin-auth/routes';

type Variables = {
  requestId: string;
};

export const app = new Hono<{ Variables: Variables }>();

app.use('*', requestId);
app.use('*', logger());
app.use(
  '*',
  cors({
    origin: env.CORS_ORIGIN ? env.CORS_ORIGIN.split(',') : '*',
    credentials: env.CORS_ORIGIN !== '*',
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

const api = new Hono<{ Variables: Variables }>();
api.route('/auth', authRoutes);
api.use('/users/*', requireUserPrincipal);
api.route('/users', userRoutes);
api.use('/devices/*', requireUserPrincipal);
api.route('/devices', deviceRoutes);
api.use('/provisioning/*', requireUserPrincipal);
api.route('/provisioning', provisioningRoutes);
api.route('/capabilities', capabilityRoutes);
api.route('/cases', caseRoutes);
api.use('/case-deployments/*', requireUserPrincipal);
api.route('/case-deployments', caseDeploymentRoutes);
api.route('/mall-recommendations', mallRecommendationRoutes);
api.route('/ota', otaRoutes);

const deviceApi = new Hono<{ Variables: Variables }>();
deviceApi.use('*', requireDevicePrincipal);
deviceApi.route('/ota', deviceOtaRoutes);
deviceApi.route('/case-deployments', deviceCaseDeploymentRoutes);
deviceApi.route('/capabilities', capabilityRoutes);

const admin = new Hono<{ Variables: Variables }>();
admin.use('*', requireAdminPrincipal);
admin.route('/auth', adminAuthRoutes);
admin.route('/users', userRoutes);
admin.route('/devices', deviceRoutes);
admin.route('/cases', caseRoutes);
admin.route('/case-deployments', caseDeploymentRoutes);
admin.route('/mall-recommendations', mallRecommendationRoutes);
admin.route('/media-assets', mediaAssetRoutes);
admin.route('/ota', adminOtaRoutes);
admin.route('/audit', auditRoutes);

app.route('/api/admin', admin);
app.route('/api/device', deviceApi);
app.route('/api', api);

if (import.meta.main) {
  serve(
    {
      fetch: app.fetch,
      port: env.PORT,
    },
    () => {
      console.log(`[Server] EspLink Hono API listening on ${env.PORT}`);
    },
  );
}
