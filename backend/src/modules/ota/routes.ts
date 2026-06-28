import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import {
  CreateFirmwareReleaseRequestSchema,
  DeviceOtaResultRequestSchema,
  FirmwareOtaAttemptListQuerySchema,
  FirmwareReleaseListQuerySchema,
  RollbackFirmwareReleaseRequestSchema,
  UpdateFirmwareReleaseStatusRequestSchema,
} from '../../contracts/http';
import { ApiError } from '../../lib/api-error';
import type { AppVariables } from '../../lib/principals';
import { jsonValidator } from '../../lib/zod-validator';
import {
  createFirmwareRelease,
  getCurrentDeviceOtaTask,
  getFirmwareRelease,
  listFirmwareOtaAttempts,
  listFirmwareReleases,
  listPublishedFirmwareReleases,
  publishFirmwareRelease,
  recordDeviceOtaResult,
  rollbackFirmwareRelease,
  updateFirmwareReleaseStatus,
} from './service';

export const otaRoutes = new Hono()
  .get(
    '/releases',
    zValidator('query', FirmwareReleaseListQuerySchema, (result) => {
      if (!result.success) {
        throw new ApiError(400, 'validation_failed', 'Query validation failed', {
          issues: result.error.issues,
        });
      }
    }),
    async (c) => {
      const query = c.req.valid('query');
      return c.json(await listPublishedFirmwareReleases(query));
    },
  )
  .get('/tasks/current', (c) => c.json({ task: null }));

export const adminOtaRoutes = new Hono<{ Variables: AppVariables }>()
  .get(
    '/releases',
    zValidator('query', FirmwareReleaseListQuerySchema, (result) => {
      if (!result.success) {
        throw new ApiError(400, 'validation_failed', 'Query validation failed', {
          issues: result.error.issues,
        });
      }
    }),
    async (c) => {
      const query = c.req.valid('query');
      return c.json(await listFirmwareReleases(query));
    },
  )
  .get(
    '/attempts',
    zValidator('query', FirmwareOtaAttemptListQuerySchema, (result) => {
      if (!result.success) {
        throw new ApiError(400, 'validation_failed', 'Query validation failed', {
          issues: result.error.issues,
        });
      }
    }),
    async (c) => {
      const query = c.req.valid('query');
      return c.json(await listFirmwareOtaAttempts(query));
    },
  )
  .post('/releases', jsonValidator(CreateFirmwareReleaseRequestSchema), async (c) => {
    const principal = c.get('adminPrincipal')!;
    const body = c.req.valid('json');

    return c.json(
      await createFirmwareRelease({
        body,
        principal,
        requestId: c.get('requestId'),
      }),
      201,
    );
  })
  .post('/releases/rollback', jsonValidator(RollbackFirmwareReleaseRequestSchema), async (c) => {
    const principal = c.get('adminPrincipal')!;
    const body = c.req.valid('json');

    return c.json(
      await rollbackFirmwareRelease({
        body,
        principal,
        requestId: c.get('requestId'),
      }),
    );
  })
  .post('/releases/:id/publish', async (c) => {
    const principal = c.get('adminPrincipal')!;

    return c.json(
      await publishFirmwareRelease({
        id: c.req.param('id'),
        principal,
        requestId: c.get('requestId'),
      }),
    );
  })
  .get('/releases/:id', async (c) => {
    return c.json(await getFirmwareRelease(c.req.param('id')));
  })
  .patch('/releases/:id/status', jsonValidator(UpdateFirmwareReleaseStatusRequestSchema), async (c) => {
    const principal = c.get('adminPrincipal')!;
    const body = c.req.valid('json');

    return c.json(
      await updateFirmwareReleaseStatus({
        id: c.req.param('id'),
        body,
        principal,
        requestId: c.get('requestId'),
      }),
    );
  });

export const deviceOtaRoutes = new Hono<{ Variables: AppVariables }>()
  .get('/tasks/current', async (c) => {
    const principal = c.get('devicePrincipal')!;
    return c.json(await getCurrentDeviceOtaTask(principal.deviceId));
  })
  .post('/results', jsonValidator(DeviceOtaResultRequestSchema), async (c) => {
    const principal = c.get('devicePrincipal')!;
    const body = c.req.valid('json');

    return c.json(
      await recordDeviceOtaResult({
        deviceId: principal.deviceId,
        body,
        requestId: c.get('requestId'),
      }),
    );
  });
