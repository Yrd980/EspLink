import { and, eq } from 'drizzle-orm';
import type {
  CapabilitySummary,
  CaseCompatibilityResponse,
} from '../../contracts/http';
import { db, schema } from '../../db';
import { buildCapabilitySummary, findLatestCapabilityReport } from '../capabilities/service';
import {
  findPublishedCaseWithCurrentVersion,
  type CaseVersionRow,
} from './service';

function readStringArray(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];
}

function parseVersion(version: string | null) {
  if (!version) {
    return null;
  }

  const parts = version
    .trim()
    .replace(/^v/i, '')
    .split('.')
    .map((part) => Number.parseInt(part, 10));

  if (parts.some((part) => Number.isNaN(part))) {
    return null;
  }

  return parts;
}

function compareVersions(left: string | null, right: string | null) {
  const leftParts = parseVersion(left);
  const rightParts = parseVersion(right);

  if (!leftParts || !rightParts) {
    return left === right ? 0 : null;
  }

  const length = Math.max(leftParts.length, rightParts.length);

  for (let index = 0; index < length; index += 1) {
    const leftValue = leftParts[index] ?? 0;
    const rightValue = rightParts[index] ?? 0;

    if (leftValue > rightValue) {
      return 1;
    }

    if (leftValue < rightValue) {
      return -1;
    }
  }

  return 0;
}

function caseVersionProjection(version: CaseVersionRow | null) {
  return version
    ? {
        id: version.id,
        version: version.version,
        minimumFirmwareVersion: version.minimumFirmwareVersion,
        recommendedFirmwareVersion: version.recommendedFirmwareVersion,
      }
    : null;
}

function hasArtifactMetadata(version: CaseVersionRow) {
  return Boolean(
    version.artifactUrl.trim() &&
      version.artifactStorageKey.trim() &&
      version.checksumSha256.trim(),
  );
}

function incompatible(
  reason: NonNullable<CaseCompatibilityResponse['reason']>,
  message: string,
  input: {
    version: CaseVersionRow | null;
    capabilitySummary: CapabilitySummary | null;
    details?: Record<string, unknown>;
  },
): CaseCompatibilityResponse {
  return {
    compatible: false,
    reason,
    message,
    ...(input.details ? { details: input.details } : {}),
    caseVersion: caseVersionProjection(input.version),
    capabilitySummary: input.capabilitySummary,
  };
}

export async function evaluateCaseCompatibility(input: {
  userId: string;
  slug: string;
  deviceId: string;
}): Promise<CaseCompatibilityResponse> {
  const [device] = await db
    .select({
      id: schema.devices.id,
      boardType: schema.devices.boardType,
      firmwareVersion: schema.devices.firmwareVersion,
    })
    .from(schema.devices)
    .where(
      and(
        eq(schema.devices.id, input.deviceId),
        eq(schema.devices.ownerUserId, input.userId),
      ),
    )
    .limit(1);

  if (!device) {
    return incompatible('device_not_owned', 'Device is not owned by the current user', {
      version: null,
      capabilitySummary: null,
      details: { deviceId: input.deviceId },
    });
  }

  const publishedCase = await findPublishedCaseWithCurrentVersion(input.slug);

  if (!publishedCase) {
    return incompatible('case_inactive', 'Case is not published', {
      version: null,
      capabilitySummary: null,
      details: { slug: input.slug },
    });
  }

  if (!publishedCase.version) {
    return incompatible('case_version_unavailable', 'Case has no published version', {
      version: null,
      capabilitySummary: null,
      details: { slug: input.slug },
    });
  }

  if (!hasArtifactMetadata(publishedCase.version)) {
    return incompatible('artifact_unavailable', 'Case artifact metadata is unavailable', {
      version: publishedCase.version,
      capabilitySummary: null,
      details: { slug: input.slug },
    });
  }

  const latestReport = await findLatestCapabilityReport(device.id);

  if (!latestReport) {
    return incompatible('device_capability_unknown', 'Device has not reported capabilities', {
      version: publishedCase.version,
      capabilitySummary: null,
      details: { deviceId: device.id },
    });
  }

  const capabilitySummary = buildCapabilitySummary({
    boardType: latestReport.boardType ?? device.boardType,
    firmwareVersion: latestReport.firmwareVersion ?? device.firmwareVersion,
    rawFacts: latestReport.rawFacts as Record<string, unknown>,
  });
  const supportedBoardTypes = readStringArray(publishedCase.version.supportedBoardTypes).map((boardType) =>
    boardType.toLowerCase(),
  );
  const boardType = capabilitySummary.caseCompatibilityInputs.boardType;

  if (supportedBoardTypes.length > 0 && (!boardType || !supportedBoardTypes.includes(boardType))) {
    return incompatible('board_unsupported', 'Device board type is not supported by this case', {
      version: publishedCase.version,
      capabilitySummary,
      details: {
        boardType,
        supportedBoardTypes,
      },
    });
  }

  const requiredCapabilities = readStringArray(publishedCase.version.requiredCapabilities).map((capability) =>
    capability.toLowerCase(),
  );
  const deviceCapabilities = new Set(
    capabilitySummary.caseCompatibilityInputs.capabilities.map((capability) => capability.toLowerCase()),
  );
  const missingCapabilities = requiredCapabilities.filter((capability) => !deviceCapabilities.has(capability));

  if (missingCapabilities.length > 0) {
    return incompatible('capability_missing', 'Device is missing required capabilities', {
      version: publishedCase.version,
      capabilitySummary,
      details: { missingCapabilities },
    });
  }

  const firmwareComparison = compareVersions(
    capabilitySummary.caseCompatibilityInputs.firmwareVersion,
    publishedCase.version.minimumFirmwareVersion,
  );

  if (firmwareComparison !== null && firmwareComparison < 0) {
    return incompatible('firmware_too_low', 'Device firmware is below the case minimum', {
      version: publishedCase.version,
      capabilitySummary,
      details: {
        firmwareVersion: capabilitySummary.caseCompatibilityInputs.firmwareVersion,
        minimumFirmwareVersion: publishedCase.version.minimumFirmwareVersion,
      },
    });
  }

  return {
    compatible: true,
    reason: null,
    message: null,
    caseVersion: caseVersionProjection(publishedCase.version),
    capabilitySummary,
  };
}

export async function assertCaseDeploymentAllowed(input: {
  userId: string;
  slug: string;
  deviceId: string;
}) {
  const compatibility = await evaluateCaseCompatibility(input);

  if (!compatibility.compatible) {
    return {
      allowed: false as const,
      compatibility,
      caseVersion: null,
    };
  }

  const publishedCase = await findPublishedCaseWithCurrentVersion(input.slug);

  return {
    allowed: true as const,
    compatibility,
    caseVersion: publishedCase!.version!,
  };
}
