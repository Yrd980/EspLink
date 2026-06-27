import Constants from 'expo-constants';

type MobileExtra = {
  apiBaseUrl?: string;
  authingIssuer?: string;
  authingClientId?: string;
};

const extra = (Constants.expoConfig?.extra ?? {}) as MobileExtra;

function normalizeBaseUrl(value: string | undefined) {
  return (value ?? 'http://localhost:3000').replace(/\/+$/, '');
}

export const mobileConfig = {
  apiBaseUrl: normalizeBaseUrl(process.env.EXPO_PUBLIC_API_BASE_URL ?? extra.apiBaseUrl),
  authingIssuer: process.env.EXPO_PUBLIC_AUTHING_ISSUER ?? extra.authingIssuer ?? '',
  authingClientId: process.env.EXPO_PUBLIC_AUTHING_CLIENT_ID ?? extra.authingClientId ?? '',
};

export function isAuthingConfigured() {
  return Boolean(mobileConfig.authingIssuer && mobileConfig.authingClientId);
}
