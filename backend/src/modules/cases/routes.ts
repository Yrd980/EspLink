import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import {
  AdminCaseListQuerySchema,
  CaseCompatibilityQuerySchema,
  CreateCaseRequestSchema,
  CreateCaseVersionRequestSchema,
  PublicCaseListQuerySchema,
  UpdateCaseImagesRequestSchema,
  UpdateCaseRequestSchema,
} from '../../contracts/http';
import { ApiError } from '../../lib/api-error';
import { verifyAuthingAccessToken } from '../../lib/authing';
import { resolveUserPrincipal } from '../../lib/principal-resolver';
import type { AppVariables } from '../../lib/principals';
import { jsonValidator } from '../../lib/zod-validator';
import { evaluateCaseCompatibility } from './compatibility';
import {
  createAdminCase,
  createAdminCaseVersion,
  getAdminCaseDetail,
  getPublishedCaseDetail,
  listAdminCases,
  listPublishedCases,
  publishAdminCaseVersion,
  updateAdminCase,
  updateAdminCaseImages,
} from './service';

export const publicCaseRoutes = new Hono<{ Variables: AppVariables }>()
  .get(
    '/',
    zValidator('query', PublicCaseListQuerySchema, (result) => {
      if (!result.success) {
        throw new ApiError(400, 'validation_failed', 'Query validation failed', {
          issues: result.error.issues,
        });
      }
    }),
    async (c) => {
      const query = c.req.valid('query');
      return c.json(await listPublishedCases(query));
    },
  )
  .get(
    '/:slug/compatibility',
    zValidator('query', CaseCompatibilityQuerySchema, (result) => {
      if (!result.success) {
        throw new ApiError(400, 'validation_failed', 'Query validation failed', {
          issues: result.error.issues,
        });
      }
    }),
    async (c) => {
      const claims = await verifyAuthingAccessToken(c.req.header('authorization'));
      const principal = await resolveUserPrincipal(claims);
      const query = c.req.valid('query');

      c.set('userPrincipal', principal);

      return c.json(
        await evaluateCaseCompatibility({
          userId: principal.userId,
          slug: c.req.param('slug'),
          deviceId: query.deviceId,
        }),
      );
    },
  )
  .get('/:slug', async (c) => {
    return c.json(await getPublishedCaseDetail(c.req.param('slug')));
  });

export const adminCaseRoutes = new Hono<{ Variables: AppVariables }>()
  .get(
    '/',
    zValidator('query', AdminCaseListQuerySchema, (result) => {
      if (!result.success) {
        throw new ApiError(400, 'validation_failed', 'Query validation failed', {
          issues: result.error.issues,
        });
      }
    }),
    async (c) => {
      const query = c.req.valid('query');
      return c.json(await listAdminCases(query));
    },
  )
  .post('/', jsonValidator(CreateCaseRequestSchema), async (c) => {
    const principal = c.get('adminPrincipal')!;
    const body = c.req.valid('json');

    return c.json(
      await createAdminCase({
        body,
        principal,
        requestId: c.get('requestId'),
      }),
      201,
    );
  })
  .get('/:slug', async (c) => c.json(await getAdminCaseDetail(c.req.param('slug'))))
  .patch('/:slug', jsonValidator(UpdateCaseRequestSchema), async (c) => {
    const principal = c.get('adminPrincipal')!;
    const body = c.req.valid('json');

    return c.json(
      await updateAdminCase({
        slug: c.req.param('slug'),
        body,
        principal,
        requestId: c.get('requestId'),
      }),
    );
  })
  .put('/:slug/images', jsonValidator(UpdateCaseImagesRequestSchema), async (c) => {
    const principal = c.get('adminPrincipal')!;
    const body = c.req.valid('json');

    return c.json(
      await updateAdminCaseImages({
        slug: c.req.param('slug'),
        body,
        principal,
        requestId: c.get('requestId'),
      }),
    );
  })
  .post('/:slug/versions', jsonValidator(CreateCaseVersionRequestSchema), async (c) => {
    const principal = c.get('adminPrincipal')!;
    const body = c.req.valid('json');

    return c.json(
      await createAdminCaseVersion({
        slug: c.req.param('slug'),
        body,
        principal,
        requestId: c.get('requestId'),
      }),
      201,
    );
  })
  .post('/:slug/versions/:versionId/publish', async (c) => {
    const principal = c.get('adminPrincipal')!;

    return c.json(
      await publishAdminCaseVersion({
        slug: c.req.param('slug'),
        versionId: c.req.param('versionId'),
        principal,
        requestId: c.get('requestId'),
      }),
    );
  });
