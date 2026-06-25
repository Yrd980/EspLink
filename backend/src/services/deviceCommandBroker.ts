import redis from '../config/redis';

function channelFor(instanceId: string) {
  return `device:commands:${instanceId}`;
}

async function publish(instanceId: string, { mac, payload }: { mac: string; payload: unknown }) {
  const subscribers = await redis.publish(channelFor(instanceId), JSON.stringify({ mac, payload }));
  return { published: subscribers > 0, subscribers };
}

function subscribe(instanceId: string, handler: (message: unknown) => void, { redisClient = redis } = {}) {
  const channel = channelFor(instanceId);

  if ((redisClient as any).isEnabled === false) {
    return { channel, subscriber: null };
  }

  const subscriber = redisClient.duplicate();

  subscriber.on('message', (messageChannel, raw) => {
    if (messageChannel !== channel) return;
    try {
      const message = JSON.parse(raw);
      handler(message);
    } catch {}
  });

  subscriber.subscribe(channel, (err) => {
    if (err) console.error('[DeviceCommandBroker] subscribe error:', err.message);
  });

  return { channel, subscriber };
}

export { channelFor, publish, subscribe };

export default { channelFor, publish, subscribe };
