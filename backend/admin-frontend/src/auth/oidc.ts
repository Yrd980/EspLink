import { adminApi } from '../api';

const DEFAULT_SCOPE = [
  'openid',
  'phone',
  'email',
  'profile',
  'devices_read',
  'devices_manage',
  'cases_manage',
  'recommendations_manage',
  'ota_manage',
  'users_read',
  'audit_read',
].join(' ');

const PKCE_STORAGE_KEY = 'esplink-admin-pkce';

type PkceSession = {
  state: string;
  codeVerifier: string;
  redirectUri: string;
};

export class OidcConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OidcConfigError';
  }
}

function getConfig() {
  const issuer = import.meta.env.VITE_AUTHING_ISSUER?.replace(/\/+$/, '');
  const clientId = import.meta.env.VITE_AUTHING_CLIENT_ID;

  if (!issuer || !clientId) {
    throw new OidcConfigError('Authing login is not configured. Set VITE_AUTHING_ISSUER and VITE_AUTHING_CLIENT_ID in backend/admin-frontend/.env.local.');
  }

  return {
    issuer,
    clientId,
    scope: import.meta.env.VITE_AUTHING_SCOPE ?? DEFAULT_SCOPE,
  };
}

function getOidcEndpoints(issuer: string) {
  return {
    authorizationEndpoint: `${issuer}/auth`,
  };
}

function base64UrlEncode(bytes: ArrayBuffer | Uint8Array) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const binary = String.fromCharCode(...view);
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function randomUrlSafeString(byteLength: number) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

function readPkceSession(expectedState: string) {
  const raw = sessionStorage.getItem(PKCE_STORAGE_KEY);
  sessionStorage.removeItem(PKCE_STORAGE_KEY);

  if (!raw) {
    throw new Error('Login session was not found. Start sign-in again.');
  }

  const session = JSON.parse(raw) as Partial<PkceSession>;

  if (!session.state || !session.codeVerifier || !session.redirectUri || session.state !== expectedState) {
    throw new Error('Login state is invalid. Start sign-in again.');
  }

  return session as PkceSession;
}

export function startAuthingLogin() {
  const config = getConfig();
  const endpoints = getOidcEndpoints(config.issuer);
  const state = randomUrlSafeString(32);
  const codeVerifier = randomUrlSafeString(64);
  const redirectUri = `${window.location.origin}/login`;

  sessionStorage.setItem(PKCE_STORAGE_KEY, JSON.stringify({ state, codeVerifier, redirectUri }));

  const url = new URL(endpoints.authorizationEndpoint);
  url.searchParams.set('client_id', config.clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', config.scope);
  url.searchParams.set('state', state);
  url.searchParams.set('code_challenge', codeVerifier);
  url.searchParams.set('code_challenge_method', 'plain');

  window.location.href = url.toString();
}

export async function completeAuthingLogin(search: string) {
  const params = new URLSearchParams(search);
  const error = params.get('error');
  const errorDescription = params.get('error_description');

  if (error) {
    throw new Error(errorDescription ? `${error}: ${errorDescription}` : error);
  }

  const code = params.get('code');
  const state = params.get('state');

  if (!code || !state) {
    return null;
  }

  const session = readPkceSession(state);
  const tokenResponse = await adminApi.exchangeAuthingCode({
    code,
    redirectUri: session.redirectUri,
    codeVerifier: session.codeVerifier,
  });

  window.history.replaceState({}, document.title, '/login');
  return tokenResponse.accessToken;
}
