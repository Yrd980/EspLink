import { desc, eq } from 'drizzle-orm';
import type {
  CapabilitySummary,
  DeviceCapabilityReportRequest,
} from '../../contracts/http';
import { db, schema } from '../../db';

type CapabilityRegistryEntry = {
  boardType: string;
  capabilities: string[];
  commands: string[];
};

const DEFAULT_COMMANDS = ['status.read'];

const CAPABILITY_REGISTRY: CapabilityRegistryEntry[] = [
  {
    boardType: 'esp32-s3',
    capabilities: ['wifi', 'ble', 'ota', 'case_deployment'],
    commands: ['status.read', 'case.deploy', 'ota.check'],
  },
  {
    boardType: 'esp32',
    capabilities: ['wifi', 'ble', 'ota'],
    commands: ['status.read', 'ota.check'],
  },
];

export function getCapabilityRegistry() {
  return CAPABILITY_REGISTRY.map((entry) => ({
    boardType: entry.boardType,
    supportedCapabilities: entry.capabilities,
    commands: entry.commands,
  }));
}

function normalizeBoardType(boardType: string | null | undefined) {
  return boardType?.trim().toLowerCase() || null;
}

function normalizeFirmwareVersion(firmwareVersion: string | null | undefined) {
  return firmwareVersion?.trim() || null;
}

function readStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function readReportedCapabilities(rawFacts: Record<string, unknown>) {
  return [
    ...readStringArray(rawFacts.capabilities),
    ...readStringArray(rawFacts.supportedCapabilities),
    ...readStringArray(rawFacts.features),
  ].map((capability) => capability.trim().toLowerCase());
}

function uniqueSorted(values: string[]) {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

export function buildCapabilitySummary(input: {
  boardType: string | null;
  firmwareVersion: string | null;
  rawFacts?: Record<string, unknown>;
}): CapabilitySummary {
  const boardType = normalizeBoardType(input.boardType);
  const firmwareVersion = normalizeFirmwareVersion(input.firmwareVersion);
  const registryEntry = CAPABILITY_REGISTRY.find((entry) => entry.boardType === boardType);
  const reportedCapabilities = input.rawFacts ? readReportedCapabilities(input.rawFacts) : [];
  const supportedCapabilities = uniqueSorted([
    ...(registryEntry?.capabilities ?? []),
    ...reportedCapabilities,
  ]);
  const commandNames = uniqueSorted([...(registryEntry?.commands ?? DEFAULT_COMMANDS)]);

  return {
    boardType,
    firmwareVersion,
    supportedCapabilities,
    commandAvailability: Object.fromEntries(
      commandNames.map((command) => [
        command,
        {
          available: registryEntry ? registryEntry.commands.includes(command) : command === 'status.read',
          reason: registryEntry ? null : 'board_type_unknown',
        },
      ]),
    ),
    caseCompatibilityInputs: {
      boardType,
      firmwareVersion,
      capabilities: supportedCapabilities,
    },
  };
}

export async function findLatestCapabilityReport(deviceId: string) {
  const [report] = await db
    .select({
      id: schema.deviceCapabilityReports.id,
      deviceId: schema.deviceCapabilityReports.deviceId,
      boardType: schema.deviceCapabilityReports.boardType,
      firmwareVersion: schema.deviceCapabilityReports.firmwareVersion,
      rawFacts: schema.deviceCapabilityReports.rawFacts,
      reportedAt: schema.deviceCapabilityReports.reportedAt,
    })
    .from(schema.deviceCapabilityReports)
    .where(eq(schema.deviceCapabilityReports.deviceId, deviceId))
    .orderBy(desc(schema.deviceCapabilityReports.reportedAt))
    .limit(1);

  return report ?? null;
}

export async function recordDeviceCapabilityReport(
  deviceId: string,
  input: DeviceCapabilityReportRequest,
) {
  const now = new Date();

  return db.transaction(async (tx) => {
    const [report] = await tx
      .insert(schema.deviceCapabilityReports)
      .values({
        deviceId,
        boardType: input.boardType,
        firmwareVersion: input.firmwareVersion,
        rawFacts: input.rawFacts,
        reportedAt: now,
      })
      .returning({
        id: schema.deviceCapabilityReports.id,
        deviceId: schema.deviceCapabilityReports.deviceId,
        boardType: schema.deviceCapabilityReports.boardType,
        firmwareVersion: schema.deviceCapabilityReports.firmwareVersion,
        reportedAt: schema.deviceCapabilityReports.reportedAt,
      });

    await tx
      .update(schema.devices)
      .set({
        boardType: normalizeBoardType(input.boardType),
        firmwareVersion: normalizeFirmwareVersion(input.firmwareVersion),
        updatedAt: now,
      })
      .where(eq(schema.devices.id, deviceId));

    return {
      report,
      capabilitySummary: buildCapabilitySummary(input),
    };
  });
}
