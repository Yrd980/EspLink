import * as AuthSession from 'expo-auth-session';
import { Platform } from 'react-native';
import { mobileConfig } from '@/services/config';

const WEB_PKCE_STORAGE_KEY = 'esplink-mobile-pkce';
const AUTHING_SCOPES = ['openid', 'profile', 'email', 'phone'];

type WebPkceSession = {
  state: string;
  codeVerifier: string;
  redirectUri: string;
};

export function getRedirectUri() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}/auth/login`;
  }

  return AuthSession.makeRedirectUri({
    scheme: 'esplink',
    path: 'auth/callback',
  });
}

function authingOidcBaseUrl() {
  const issuer = mobileConfig.authingIssuer.replace(/\/+$/, '');
  return issuer.endsWith('/oidc') ? issuer : `${issuer}/oidc`;
}

export function createAuthingDiscovery() {
  const oidcBaseUrl = authingOidcBaseUrl();
  return {
    authorizationEndpoint: `${oidcBaseUrl}/auth`,
    tokenEndpoint: `${oidcBaseUrl}/token`,
    revocationEndpoint: `${oidcBaseUrl}/token/revocation`,
  };
}

export function createAuthRequestConfig() {
  return {
    clientId: mobileConfig.authingClientId,
    redirectUri: getRedirectUri(),
    responseType: AuthSession.ResponseType.Code,
    scopes: AUTHING_SCOPES,
    usePKCE: true,
  } satisfies AuthSession.AuthRequestConfig;
}

export async function exchangeAuthingCode(params: {
  code: string;
  codeVerifier: string;
}) {
  const response = await AuthSession.exchangeCodeAsync(
    {
      clientId: mobileConfig.authingClientId,
      code: params.code,
      redirectUri: getRedirectUri(),
      extraParams: {
        code_verifier: params.codeVerifier,
      },
    },
    createAuthingDiscovery(),
  );

  return response.accessToken;
}

function base64UrlEncode(bytes: Uint8Array) {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return globalThis.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function randomUrlSafeString(byteLength: number) {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

function readWebPkceSession(expectedState: string) {
  const raw = globalThis.sessionStorage?.getItem(WEB_PKCE_STORAGE_KEY);
  globalThis.sessionStorage?.removeItem(WEB_PKCE_STORAGE_KEY);

  if (!raw) {
    throw new Error('Login session was not found. Start sign-in again.');
  }

  const session = JSON.parse(raw) as Partial<WebPkceSession>;
  if (
    !session.state ||
    !session.codeVerifier ||
    !session.redirectUri ||
    session.state !== expectedState
  ) {
    throw new Error('Login state is invalid. Start sign-in again.');
  }

  return session as WebPkceSession;
}

export function startWebAuthingLogin() {
  const discovery = createAuthingDiscovery();
  const state = randomUrlSafeString(32);
  const codeVerifier = randomUrlSafeString(64);
  const redirectUri = getRedirectUri();

  globalThis.sessionStorage?.setItem(
    WEB_PKCE_STORAGE_KEY,
    JSON.stringify({ state, codeVerifier, redirectUri }),
  );

  const url = new URL(discovery.authorizationEndpoint);
  url.searchParams.set('client_id', mobileConfig.authingClientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', AUTHING_SCOPES.join(' '));
  url.searchParams.set('state', state);
  url.searchParams.set('code_challenge', codeVerifier);
  url.searchParams.set('code_challenge_method', 'plain');

  window.location.href = url.toString();
}

export async function completeWebAuthingLogin(search: string) {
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

  const session = readWebPkceSession(state);
  const token = await exchangeAuthingCode({
    code,
    codeVerifier: session.codeVerifier,
  });

  window.history.replaceState({}, document.title, '/auth/login');
  return token;
}
