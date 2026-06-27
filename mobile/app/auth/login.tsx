import * as AuthSession from 'expo-auth-session';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { Text, View } from 'react-native';
import { ActionButton } from '@/components/ActionButton';
import { DataState } from '@/components/DataState';
import { Screen } from '@/components/Screen';
import {
  createAuthRequestConfig,
  createAuthingDiscovery,
  completeWebAuthingLogin,
  exchangeAuthingCode,
  getRedirectUri,
  startWebAuthingLogin,
} from '@/features/auth/authing';
import { isAuthingConfigured, mobileConfig } from '@/services/config';
import { useSessionStore } from '@/store/session';

export default function LoginScreen() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const setAccessToken = useSessionStore((state) => state.setAccessToken);
  const accessToken = useSessionStore((state) => state.accessToken);
  const configured = isAuthingConfigured();
  const discovery = useMemo(() => (configured ? createAuthingDiscovery() : null), [configured]);
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    createAuthRequestConfig(),
    discovery,
  );

  useEffect(() => {
    if (accessToken) {
      router.replace('/(tabs)');
    }
  }, [accessToken, router]);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }

    async function completeCallback() {
      try {
        const token = await completeWebAuthingLogin(window.location.search);
        if (token) {
          await setAccessToken(token);
          router.replace('/(tabs)');
        }
      } catch (callbackError) {
        setError(callbackError instanceof Error ? callbackError.message : 'Authing login failed');
      }
    }

    void completeCallback();
  }, [router, setAccessToken]);

  useEffect(() => {
    if (!response) {
      return;
    }

    async function finishLogin() {
      if (response?.type !== 'success') {
        if (response?.type === 'error') {
          setError(response.error?.message ?? 'Authing login failed');
        }
        return;
      }

      try {
        const codeVerifier = request?.codeVerifier;
        if (!codeVerifier) {
          setError('Missing PKCE verifier for Authing login');
          return;
        }
        const token = await exchangeAuthingCode({
          code: response.params.code,
          codeVerifier,
        });
        await setAccessToken(token);
        router.replace('/(tabs)');
      } catch (loginError) {
        setError(loginError instanceof Error ? loginError.message : 'Authing login failed');
      }
    }

    void finishLogin();
  }, [request?.codeVerifier, response, router, setAccessToken]);

  return (
    <Screen title="EspLink" subtitle="Sign in to continue.">
      {!configured ? (
        <DataState
          title="Authing is not configured"
          description="Set EXPO_PUBLIC_AUTHING_ISSUER and EXPO_PUBLIC_AUTHING_CLIENT_ID in the local mobile environment."
        />
      ) : null}

      <View
        style={{
          borderRadius: 8,
          borderWidth: 1,
          borderColor: '#D8DEE8',
          backgroundColor: '#FFFFFF',
          padding: 16,
          gap: 12,
        }}
      >
        <Text style={{ color: '#65748B', fontSize: 12 }}>Redirect URI: {getRedirectUri()}</Text>
        <Text style={{ color: '#65748B', fontSize: 12 }}>
          API: {mobileConfig.apiBaseUrl}
        </Text>
        {error ? <Text style={{ color: '#B42318' }}>{error}</Text> : null}
        <ActionButton
          label="Continue with Authing"
          disabled={!configured || !request}
          onPress={() => {
            setError(null);
            if (Platform.OS === 'web') {
              startWebAuthingLogin();
              return;
            }
            void promptAsync();
          }}
        />
      </View>
    </Screen>
  );
}
