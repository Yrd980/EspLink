import { WebSocketServer } from 'ws';
import { db } from '../config/database';
import { devices } from '../db/schema';
import { eq } from 'drizzle-orm';
import * as llmService from '../services/llmService';
import * as devicePresence from '../services/devicePresence';
import devicePresenceProjection from '../services/devicePresenceProjection';
import deviceCommandBroker from '../services/deviceCommandBroker';
import * as deviceAbuseProtection from '../services/deviceAbuseProtection';
import { normalizeVersion } from '../services/firmwareVersionPolicy';

const connections = new Map<string, any>();
const INSTANCE_ID = process.env.INSTANCE_ID || `${process.pid}`;
let connectionSeq = 0;

function nextOwnerId() {
  connectionSeq += 1;
  return `${INSTANCE_ID}:${Date.now()}:${connectionSeq}`;
}

async function checkAiRateLimit(mac: string, isBound: boolean) {
  return deviceAbuseProtection.checkAiChatRate({ mac, isBound });
}

function setup(httpServer: any) {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/device' });

  deviceCommandBroker.subscribe(INSTANCE_ID, ({ mac, payload }) => {
    sendCommand(mac, payload);
  });

  wss.on('connection', async (ws, req) => {
    const msgBuffer: any[] = [];
    const bufferMsg = (raw: any) => msgBuffer.push(raw);
    ws.on('message', bufferMsg);

    const auth = (req.headers['authorization'] || '').trim();
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
    if (!token) {
      ws.close(4001, 'Unauthorized');
      return;
    }

    let device: any;
    try {
      const [found] = await db.select().from(devices).where(eq(devices.deviceKey, token)).limit(1);
      device = found;
    } catch {
      ws.close(4001, 'DB error');
      return;
    }
    if (!device) {
      ws.close(4001, 'Unauthorized');
      return;
    }

    const mac = device.macAddress;
    const ownerId = nextOwnerId();
    const old = connections.get(mac);
    if (old && old.readyState === 1) old.close(4000, 'replaced');
    connections.set(mac, ws);

    try {
      await devicePresence.markConnected(mac);
    } catch {}
    try {
      await devicePresenceProjection.register(mac, { ownerId, instanceId: INSTANCE_ID });
    } catch {}

    ws.off('message', bufferMsg);

    ws.on('message', async (raw: any) => {
      let msg: any;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (msg.type === 'hello') {
        try {
          const firmwareVersion = normalizeVersion(msg.firmware_version);
          if (firmwareVersion || msg.capabilities) {
            await db
              .update(devices)
              .set({
                ...(firmwareVersion ? { firmware: firmwareVersion } : {}),
                ...(msg.capabilities ? { capabilities: JSON.stringify(msg.capabilities) } : {}),
              })
              .where(eq(devices.macAddress, mac));
          }
          await devicePresence.markHeartbeat(mac);
          await devicePresenceProjection.heartbeat(mac, { ownerId });
        } catch {}
        const [latest] = await db.select({ wechatUserId: devices.wechatUserId }).from(devices).where(eq(devices.macAddress, mac)).limit(1);
        ws.send(JSON.stringify({ type: 'hello_ack', is_bound: latest?.wechatUserId != null }));
      } else if (msg.type === 'ping') {
        try {
          await devicePresence.markHeartbeat(mac);
          await devicePresenceProjection.heartbeat(mac, { ownerId });
        } catch {}
        ws.send(JSON.stringify({ type: 'pong' }));
      } else if (msg.type === 'ai_chat') {
        const { session_id, messages } = msg;
        if (!Array.isArray(messages) || messages.length === 0) {
          ws.send(JSON.stringify({ type: 'ai_error', session_id, error: 'messages 不能为空' }));
          return;
        }
        const allowed = await checkAiRateLimit(mac, device.wechatUserId != null);
        if (!allowed) {
          ws.send(JSON.stringify({ type: 'ai_error', session_id, error: '请求过于频繁，请稍后再试' }));
          return;
        }
        const { model, apiKeyId } = await llmService.getModelForDevice(mac);
        await llmService.streamChat({
          messages,
          model,
          mac,
          apiKeyId,
          onChunk: (delta: string) => {
            if (ws.readyState === 1) {
              ws.send(JSON.stringify({ type: 'ai_chunk', session_id, delta }));
            }
          },
          onDone: ({ inputTokens, outputTokens }: any) => {
            if (ws.readyState === 1) {
              ws.send(JSON.stringify({ type: 'ai_done', session_id, usage: { input_tokens: inputTokens, output_tokens: outputTokens } }));
            }
          },
          onError: (err: any) => {
            if (ws.readyState === 1) {
              ws.send(JSON.stringify({ type: 'ai_error', session_id, error: err.message }));
            }
          },
        });
      } else if (msg.type === 'status' || msg.type === 'event') {
        console.log(`[WS] ${mac} ${msg.type}:`, JSON.stringify(msg.payload));
      }
    });

    ws.on('close', async () => {
      if (connections.get(mac) !== ws) return;
      connections.delete(mac);
      try {
        await devicePresence.markDisconnected(mac);
        await devicePresenceProjection.disconnect(mac, { ownerId });
      } catch {}
    });

    ws.on('error', (err: any) => {
      console.error(`[WS] ${mac} error:`, err.message);
    });

    console.log(`[WS] device connected: ${mac}`);
    for (const raw of msgBuffer) ws.emit('message', raw);
  });

  console.log('[WS] WebSocket 服务已启动，路径 /ws/device');
  return wss;
}

function sendCommand(mac: string, payload: unknown) {
  const ws = connections.get(mac);
  if (!ws || ws.readyState !== 1) return false;
  ws.send(JSON.stringify({ type: 'command', payload }));
  return true;
}

function isConnected(mac: string) {
  const ws = connections.get(mac);
  return !!(ws && ws.readyState === 1);
}

export { setup, sendCommand, isConnected, checkAiRateLimit };
export default { setup, sendCommand, isConnected, checkAiRateLimit };
