import Constants from 'expo-constants';

type MobileExtra = {
  apiBaseUrl?: string;
  authingIssuer?: string;
  authingClientId?: string;
};

const extra = (Constants.expoConfig?.extra ?? {}) as MobileExtra;

export function normalizeBaseUrl(value: string | undefined) {
  return (value ?? 'http://localhost:3000').replace(/\/+$/, '');
}

function resolveApiBaseUrl() {
  const configured = normalizeBaseUrl(process.env.EXPO_PUBLIC_API_BASE_URL ?? extra.apiBaseUrl);

  if (
    typeof window !== 'undefined' &&
    window.location.hostname === 'localhost' &&
    !process.env.EXPO_PUBLIC_API_BASE_URL
  ) {
    try {
      const url = new URL(configured);
      if (url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
        url.hostname = 'localhost';
        return url.toString().replace(/\/+$/, '');
      }
    } catch {
      return configured;
    }
  }

  return configured;
}

export const mobileConfig = {
  apiBaseUrl: resolveApiBaseUrl(),
  authingIssuer: process.env.EXPO_PUBLIC_AUTHING_ISSUER ?? extra.authingIssuer ?? '',
  authingClientId: process.env.EXPO_PUBLIC_AUTHING_CLIENT_ID ?? extra.authingClientId ?? '',
};

export function isAuthingConfigured() {
  return Boolean(mobileConfig.authingIssuer && mobileConfig.authingClientId);
}
