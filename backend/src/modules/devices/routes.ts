import { and, eq, isNull } from 'drizzle-orm';
import { Hono } from 'hono';
import {
  BindDeviceRequestSchema,
  RegisterDeviceRequestSchema,
} from '../../contracts/http';
import { db, schema } from '../../db';
import { ApiError } from '../../lib/api-error';
import type { AppVariables } from '../../lib/principals';
import { jsonValidator } from '../../lib/zod-validator';
import {
  buildCapabilitySummary,
  findLatestCapabilityReport,
} from '../capabilities/service';
import { getBindableProvisioningSession } from '../provisioning/service';
import { registerDevice } from './service';

function serializeDevice(device: {
  id: string;
  hardwareId: string;
  displayName: string | null;
  boardType: string | null;
  firmwareVersion: string | null;
  isOnline: boolean;
  lastSeenAt: Date | null;
  activeCaseVersionId: string | null;
}) {
  return {
    id: device.id,
    hardwareId: device.hardwareId,
    displayName: device.displayName,
    boardType: device.boardType,
    firmwareVersion: device.firmwareVersion,
    isOnline: device.isOnline,
    lastSeenAt: device.lastSeenAt?.toISOString() ?? null,
    activeCaseVersionId: device.activeCaseVersionId,
  };
}

function serializeActiveCase(
  activeCase: {
    caseId: string;
    slug: string;
    title: string;
    caseVersionId: string;
    version: string;
  } | null,
) {
  return activeCase;
}

async function findActiveCase(activeCaseVersionId: string | null) {
  if (!activeCaseVersionId) {
    return null;
  }

  const [activeCase] = await db
    .select({
      caseId: schema.cases.id,
      slug: schema.cases.slug,
      title: schema.cases.title,
      caseVersionId: schema.caseVersions.id,
      version: schema.caseVersions.version,
    })
    .from(schema.caseVersions)
    .innerJoin(schema.cases, eq(schema.caseVersions.caseId, schema.cases.id))
    .where(eq(schema.caseVersions.id, activeCaseVersionId))
    .limit(1);

  return activeCase ?? null;
}

async function buildDeviceDetail(device: {
  id: string;
  hardwareId: string;
  displayName: string | null;
  boardType: string | null;
  firmwareVersion: string | null;
  isOnline: boolean;
  lastSeenAt: Date | null;
  activeCaseVersionId: string | null;
}) {
  const [latestReport, activeCase] = await Promise.all([
    findLatestCapabilityReport(device.id),
    findActiveCase(device.activeCaseVersionId),
  ]);

  return {
    device: serializeDevice(device),
    capabilitySummary: buildCapabilitySummary({
      boardType: latestReport?.boardType ?? device.boardType,
      firmwareVersion: latestReport?.firmwareVersion ?? device.firmwareVersion,
      rawFacts: latestReport?.rawFacts as Record<string, unknown> | undefined,
    }),
    activeCase: serializeActiveCase(activeCase),
    latestReport,
  };
}

export const deviceRegistrationRoutes = new Hono<{ Variables: AppVariables }>().post(
  '/registrations',
  jsonValidator(RegisterDeviceRequestSchema),
  async (c) => {
    const input = c.req.valid('json');
    const result = await registerDevice(input);

    return c.json(
      {
        device: {
          id: result.device.id,
          hardwareId: result.device.hardwareId,
          boardType: result.device.boardType,
          firmwareVersion: result.device.firmwareVersion,
          isBound: result.isBound,
        },
        credential: {
          id: result.credential.credentialId,
          token: result.credential.token,
        },
      },
      201,
    );
  },
);

const deviceListRoute = new Hono<{ Variables: AppVariables }>().get('/', async (c) => {
  const principal = c.get('userPrincipal')!;
  const devices = await db
    .select({
      id: schema.devices.id,
      hardwareId: schema.devices.hardwareId,
      displayName: schema.devices.displayName,
      boardType: schema.devices.boardType,
      firmwareVersion: schema.devices.firmwareVersion,
      isOnline: schema.devices.isOnline,
      lastSeenAt: schema.devices.lastSeenAt,
      activeCaseVersionId: schema.devices.activeCaseVersionId,
    })
    .from(schema.devices)
    .where(eq(schema.devices.ownerUserId, principal.userId))
    .limit(50);

  return c.json({
    items: devices.map(serializeDevice),
    pageInfo: {
      nextCursor: null,
      hasNextPage: false,
    },
  });
});

export const adminDeviceRoutes = new Hono<{ Variables: AppVariables }>()
  .get('/', async (c) => {
    const devices = await db
      .select({
        id: schema.devices.id,
        hardwareId: schema.devices.hardwareId,
        displayName: schema.devices.displayName,
        boardType: schema.devices.boardType,
        firmwareVersion: schema.devices.firmwareVersion,
        isOnline: schema.devices.isOnline,
        lastSeenAt: schema.devices.lastSeenAt,
        activeCaseVersionId: schema.devices.activeCaseVersionId,
      })
      .from(schema.devices)
      .limit(50);

    return c.json({
      items: devices.map(serializeDevice),
      pageInfo: {
        nextCursor: null,
        hasNextPage: false,
      },
    });
  })
  .get('/:id', async (c) => {
    const [device] = await db
      .select({
        id: schema.devices.id,
        hardwareId: schema.devices.hardwareId,
        ownerUserId: schema.devices.ownerUserId,
        displayName: schema.devices.displayName,
        boardType: schema.devices.boardType,
        firmwareVersion: schema.devices.firmwareVersion,
        isOnline: schema.devices.isOnline,
        lastSeenAt: schema.devices.lastSeenAt,
        activeCaseVersionId: schema.devices.activeCaseVersionId,
      })
      .from(schema.devices)
      .where(eq(schema.devices.id, c.req.param('id')))
      .limit(1);

    if (!device) {
      throw new ApiError(404, 'not_found', 'Device was not found');
    }

    const detail = await buildDeviceDetail(device);

    return c.json({
      device: {
        ...detail.device,
        ownerUserId: device.ownerUserId,
      },
      capabilitySummary: detail.capabilitySummary,
      activeCase: detail.activeCase,
      latestCapabilityReport: detail.latestReport
        ? {
            id: detail.latestReport.id,
            boardType: detail.latestReport.boardType,
            firmwareVersion: detail.latestReport.firmwareVersion,
            reportedAt: detail.latestReport.reportedAt.toISOString(),
            rawFacts: detail.latestReport.rawFacts,
          }
        : null,
    });
  });

export const deviceRoutes = new Hono<{ Variables: AppVariables }>()
  .route('/', deviceListRoute)
  .get('/:id', async (c) => {
    const principal = c.get('userPrincipal')!;
    const [device] = await db
      .select({
        id: schema.devices.id,
        hardwareId: schema.devices.hardwareId,
        displayName: schema.devices.displayName,
        boardType: schema.devices.boardType,
        firmwareVersion: schema.devices.firmwareVersion,
        isOnline: schema.devices.isOnline,
        lastSeenAt: schema.devices.lastSeenAt,
        activeCaseVersionId: schema.devices.activeCaseVersionId,
      })
      .from(schema.devices)
      .where(
        and(
          eq(schema.devices.id, c.req.param('id')),
          eq(schema.devices.ownerUserId, principal.userId),
        ),
      )
      .limit(1);

    if (!device) {
      throw new ApiError(404, 'not_found', 'Device was not found');
    }

    const detail = await buildDeviceDetail(device);

    return c.json({
      device: detail.device,
      capabilitySummary: detail.capabilitySummary,
      activeCase: detail.activeCase,
    });
  })
  .post('/bind', jsonValidator(BindDeviceRequestSchema), async (c) => {
    const principal = c.get('userPrincipal')!;
    const input = c.req.valid('json');
    const session = await getBindableProvisioningSession(input.provisioningSessionId, principal.userId);

    if (!session.matchedDeviceId) {
      throw new ApiError(409, 'conflict', 'Provisioning session has not matched a device');
    }

    const [device] = await db
      .select({
        id: schema.devices.id,
        hardwareId: schema.devices.hardwareId,
        ownerUserId: schema.devices.ownerUserId,
        displayName: schema.devices.displayName,
        boardType: schema.devices.boardType,
        firmwareVersion: schema.devices.firmwareVersion,
        isOnline: schema.devices.isOnline,
        lastSeenAt: schema.devices.lastSeenAt,
        activeCaseVersionId: schema.devices.activeCaseVersionId,
      })
      .from(schema.devices)
      .where(eq(schema.devices.id, session.matchedDeviceId))
      .limit(1);

    if (!device) {
      throw new ApiError(404, 'not_found', 'Matched device was not found');
    }

    if (device.ownerUserId && device.ownerUserId !== principal.userId) {
      throw new ApiError(409, 'conflict', 'Device is already owned by another user');
    }

    const now = new Date();
    const [boundDevice] = await db.transaction(async (tx) => {
      const [updatedDevice] = await tx
        .update(schema.devices)
        .set({
          ownerUserId: principal.userId,
          updatedAt: now,
        })
        .where(
          and(
            eq(schema.devices.id, device.id),
            device.ownerUserId ? eq(schema.devices.ownerUserId, principal.userId) : isNull(schema.devices.ownerUserId),
          ),
        )
        .returning({
          id: schema.devices.id,
          hardwareId: schema.devices.hardwareId,
          displayName: schema.devices.displayName,
          boardType: schema.devices.boardType,
          firmwareVersion: schema.devices.firmwareVersion,
          isOnline: schema.devices.isOnline,
          lastSeenAt: schema.devices.lastSeenAt,
          activeCaseVersionId: schema.devices.activeCaseVersionId,
        });

      if (!updatedDevice) {
        throw new ApiError(409, 'conflict', 'Device ownership changed before bind completed');
      }

      await tx
        .update(schema.provisioningSessions)
        .set({
          consumedAt: now,
          updatedAt: now,
        })
        .where(
          and(
            eq(schema.provisioningSessions.id, session.id),
            isNull(schema.provisioningSessions.consumedAt),
          ),
        );

      return [updatedDevice];
    });

    return c.json({
      device: serializeDevice(boundDevice),
    });
  });
