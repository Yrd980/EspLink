import { Hono } from 'hono';
import type { WSContext } from 'hono/ws';
import { upgradeWebSocket } from '@hono/node-server';
import { ApiError } from '../../lib/api-error';
import { verifyDeviceCredential } from '../../lib/device-credentials';
import type { DevicePrincipal } from '../../lib/principals';

type DeviceSocket = {
  principal: DevicePrincipal;
  socket: WSContext;
  connectedAt: Date;
};

const deviceSockets = new Map<string, DeviceSocket>();

function sendJson(socket: WSContext, payload: unknown) {
  socket.send(JSON.stringify(payload));
}

function serializeError(error: ApiError) {
  return {
    type: 'error',
    code: error.code,
    message: error.message,
  };
}

function handleMessage(device: DeviceSocket, rawData: unknown) {
  let payload: unknown;
  try {
    payload = JSON.parse(String(rawData));
  } catch {
    sendJson(device.socket, {
      type: 'error',
      code: 'validation_failed',
      message: 'Message must be JSON',
    });
    return;
  }

  if (!payload || typeof payload !== 'object') {
    sendJson(device.socket, {
      type: 'error',
      code: 'validation_failed',
      message: 'Message must be a JSON object',
    });
    return;
  }

  const type = (payload as { type?: unknown }).type;
  if (type === 'ping') {
    sendJson(device.socket, {
      type: 'pong',
      deviceId: device.principal.deviceId,
      ts: new Date().toISOString(),
    });
    return;
  }

  if (type === 'hello') {
    sendJson(device.socket, {
      type: 'hello_ack',
      deviceId: device.principal.deviceId,
      ts: new Date().toISOString(),
    });
    return;
  }

  sendJson(device.socket, {
    type: 'error',
    code: 'validation_failed',
    message: 'Unsupported device WebSocket message type',
  });
}

export const deviceWsRoutes = new Hono().get(
  '/device',
  upgradeWebSocket(async (c) => {
    const authorization = c.req.header('authorization');
    let principal: DevicePrincipal;

    try {
      principal = await verifyDeviceCredential(authorization);
    } catch (error) {
      throw error instanceof ApiError
        ? error
        : new ApiError(401, 'unauthorized', 'Device credential is invalid or revoked');
    }

    return {
      onOpen: (_, socket) => {
        const existing = deviceSockets.get(principal.deviceId);
        existing?.socket.close(1000, 'Superseded by a new device connection');

        const connectedAt = new Date();
        const device = {
          principal,
          socket,
          connectedAt,
        };
        deviceSockets.set(principal.deviceId, device);

        sendJson(socket, {
          type: 'connected',
          deviceId: principal.deviceId,
          hardwareId: principal.hardwareId,
          ts: connectedAt.toISOString(),
        });
      },
      onMessage: (event) => {
        const device = deviceSockets.get(principal.deviceId);
        if (device) {
          handleMessage(device, event.data);
        }
      },
      onClose: () => {
        const current = deviceSockets.get(principal.deviceId);
        if (current?.principal.credentialId === principal.credentialId) {
          deviceSockets.delete(principal.deviceId);
        }
      },
      onError: () => {
        const current = deviceSockets.get(principal.deviceId);
        if (current?.principal.credentialId === principal.credentialId) {
          deviceSockets.delete(principal.deviceId);
        }
      },
    };
  }),
);

deviceWsRoutes.onError((error, c) => {
  if (error instanceof ApiError) {
    return c.json(serializeError(error), error.status);
  }
  return c.json(
    {
      type: 'error',
      code: 'internal_error',
      message: 'Unexpected WebSocket error',
    },
    500,
  );
});

export function getConnectedDeviceCount() {
  return deviceSockets.size;
}
