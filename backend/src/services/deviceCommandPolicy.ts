import * as deviceCapability from './deviceCapability';

const ALLOWED_COMMANDS = new Set(['reboot', 'ota_check', 'set_volume', 'display_message', 'ping']);

function normalizeCommand(payload: unknown) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const command = (payload as any).command ?? (payload as any).type;
  if (typeof command !== 'string') return null;
  const normalized = command.trim();
  return normalized || null;
}

function denied(command: string | null, reason: string, statusCode: number) {
  return {
    allowed: false,
    command,
    reason,
    statusCode,
  };
}

function allowed(command: string | null) {
  return {
    allowed: true,
    command,
    reason: null,
    statusCode: 200,
  };
}

function capabilityCommands(device: unknown) {
  const capabilities = deviceCapability.parseStoredCapabilities(device);
  if (!capabilities || !Array.isArray((capabilities as any).commands)) return [];
  return (capabilities as any).commands.filter((command: unknown) => typeof command === 'string');
}

function canSendCommand({
  actor,
  device,
  payload,
}: {
  actor?: { type?: string; userId?: number };
  device?: { wechat_user_id?: number | null };
  payload?: unknown;
} = {}) {
  const command = normalizeCommand(payload);
  if (!device) return denied(command, 'not_found', 404);

  if (actor?.type === 'wechat' && device.wechat_user_id !== actor.userId) {
    return denied(command, 'forbidden', 403);
  }

  if (!command || !ALLOWED_COMMANDS.has(command)) {
    return denied(command, 'unknown_command', 400);
  }

  const supportedCommands = capabilityCommands(device);
  if (supportedCommands.length > 0 && !supportedCommands.includes(command)) {
    return denied(command, 'unsupported', 400);
  }

  return allowed(command);
}

export { ALLOWED_COMMANDS, normalizeCommand, canSendCommand };

export default { ALLOWED_COMMANDS, normalizeCommand, canSendCommand };
