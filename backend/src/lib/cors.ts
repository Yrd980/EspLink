import { env } from '../env';

const configuredOrigins = env.CORS_ORIGIN
  ? env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
  : [];

function isLocalDevelopmentOrigin(origin: string) {
  if (env.NODE_ENV !== 'development') {
    return false;
  }

  try {
    const url = new URL(origin);
    return (
      (url.hostname === 'localhost' || url.hostname === '127.0.0.1') &&
      (url.protocol === 'http:' || url.protocol === 'https:')
    );
  } catch {
    return false;
  }
}

export function resolveCorsOrigin(origin: string) {
  if (!configuredOrigins.length || configuredOrigins.includes('*')) {
    return origin || '*';
  }

  if (configuredOrigins.includes(origin) || isLocalDevelopmentOrigin(origin)) {
    return origin;
  }

  return null;
}

export const corsCredentials = configuredOrigins.includes('*') ? false : true;
