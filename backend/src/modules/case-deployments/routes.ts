import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import {
  CaseDeploymentListQuerySchema,
  CreateCaseDeploymentRequestSchema,
  DeviceCaseDeploymentStatusRequestSchema,
} from '../../contracts/http';
import { ApiError } from '../../lib/api-error';
import type { AppVariables } from '../../lib/principals';
import { jsonValidator } from '../../lib/zod-validator';
import {
  createCaseDeployment,
  getCurrentDeviceCaseDeploymentTask,
  listAdminCaseDeployments,
  listCaseDeployments,
  updateDeviceCaseDeploymentStatus,
} from './service';

export const caseDeploymentRoutes = new Hono<{ Variables: AppVariables }>()
  .get(
    '/',
    zValidator('query', CaseDeploymentListQuerySchema, (result) => {
      if (!result.success) {
        throw new ApiError(400, 'validation_failed', 'Query validation failed', {
          issues: result.error.issues,
        });
      }
    }),
    async (c) => {
      const principal = c.get('userPrincipal')!;
      const query = c.req.valid('query');

      return c.json(
        await listCaseDeployments({
          userId: principal.userId,
          cursor: query.cursor,
          limit: query.limit,
        }),
      );
    },
  )
  .post('/', jsonValidator(CreateCaseDeploymentRequestSchema), async (c) => {
    const principal = c.get('userPrincipal')!;
    const input = c.req.valid('json');

    return c.json(
      await createCaseDeployment({
        userId: principal.userId,
        deviceId: input.deviceId,
        caseSlug: input.caseSlug,
      }),
      201,
    );
  });

export const adminCaseDeploymentRoutes = new Hono<{ Variables: AppVariables }>().get(
  '/',
  zValidator('query', CaseDeploymentListQuerySchema, (result) => {
    if (!result.success) {
      throw new ApiError(400, 'validation_failed', 'Query validation failed', {
        issues: result.error.issues,
      });
    }
  }),
  async (c) => {
    const query = c.req.valid('query');
    return c.json(
      await listAdminCaseDeployments({
        cursor: query.cursor,
        limit: query.limit,
      }),
    );
  },
);

export const deviceCaseDeploymentRoutes = new Hono<{ Variables: AppVariables }>()
  .get('/tasks/current', async (c) => {
    const principal = c.get('devicePrincipal')!;
    return c.json(await getCurrentDeviceCaseDeploymentTask(principal.deviceId));
  })
  .post('/:id/status', jsonValidator(DeviceCaseDeploymentStatusRequestSchema), async (c) => {
    const principal = c.get('devicePrincipal')!;
    const input = c.req.valid('json');

    return c.json(
      await updateDeviceCaseDeploymentStatus({
        deviceId: principal.deviceId,
        deploymentId: c.req.param('id'),
        status: input.status,
        errorCode: input.errorCode,
        errorMessage: input.errorMessage,
      }),
    );
  });
