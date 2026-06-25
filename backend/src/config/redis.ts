import Redis from 'ioredis';

type RedisLike = Redis & { isEnabled?: boolean };

function disabledRedisError() {
  return new Error('Redis is not configured');
}

function createDisabledSubscriber() {
  return {
    on() {
      return this;
    },
    subscribe(_channel: string, callback?: (err: Error | null, count: number) => void) {
      if (typeof callback === 'function') {
        callback(disabledRedisError(), 0);
      }
    },
    disconnect() {},
  };
}

function createDisabledRedis() {
  const reject = () => Promise.reject(disabledRedisError());

  return {
    isEnabled: false,
    duplicate: createDisabledSubscriber,
    publish: async () => 0,
    ping: reject,
    get: reject,
    set: reject,
    setex: reject,
    eval: reject,
    ttl: reject,
    del: reject,
  };
}

function createRedisClient() {
  if (!process.env.REDIS_HOST) {
    console.warn('[Redis] REDIS_HOST is not set; Redis-backed features are disabled');
    return createDisabledRedis();
  }

  const redis = new Redis({
    host: process.env.REDIS_HOST,
    port: Number.parseInt(process.env.REDIS_PORT ?? '6379', 10) || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: true,
  });

  const client = redis as RedisLike;
  client.isEnabled = true;
  client.on('connect', () => console.log('[Redis] connected'));
  client.on('error', (err: Error) => console.error('[Redis] error:', err.message));
  return client;
}

export default createRedisClient();
