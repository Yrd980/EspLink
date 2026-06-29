import * as AuthSession from 'expo-auth-session';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { Text, TextInput, View } from 'react-native';
import { ActionButton } from '@/components/ActionButton';
import { DataState } from '@/components/DataState';
import { Screen } from '@/components/Screen';
import {
  createAuthRequestConfig,
  createAuthingDiscovery,
  completeNativeAuthingLogin,
  completeWebAuthingLogin,
  exchangeAuthingCode,
  getRedirectUri,
  saveNativeAuthingSession,
  startWebAuthingLogin,
} from '@/features/auth/authing';
import { isAuthingConfigured, mobileConfig } from '@/services/config';
import { useAppConfigStore } from '@/store/app-config';
import { useSessionStore } from '@/store/session';

export default function LoginScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string; state?: string; error?: string; error_description?: string }>();
  const [error, setError] = useState<string | null>(null);
  const apiBaseUrl = useAppConfigStore((state) => state.apiBaseUrl);
  const setApiBaseUrl = useAppConfigStore((state) => state.setApiBaseUrl);
  const resetApiBaseUrl = useAppConfigStore((state) => state.resetApiBaseUrl);
  const setAccessToken = useSessionStore((state) => state.setAccessToken);
  const accessToken = useSessionStore((state) => state.accessToken);
  const [apiBaseUrlInput, setApiBaseUrlInput] = useState(apiBaseUrl);
  const [developmentToken, setDevelopmentToken] = useState('');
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
    setApiBaseUrlInput(apiBaseUrl);
  }, [apiBaseUrl]);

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
    if (Platform.OS === 'web' || (!params.code && !params.error)) {
      return;
    }

    async function finishNativeCallback() {
      try {
        const token = await completeNativeAuthingLogin(params);
        if (token) {
          await setAccessToken(token);
          router.replace('/(tabs)');
        }
      } catch (loginError) {
        setError(loginError instanceof Error ? loginError.message : 'Authing login failed');
      }
    }

    void finishNativeCallback();
  }, [
    params.code,
    params.error,
    params.error_description,
    params.state,
    router,
    setAccessToken,
  ]);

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
          API: {apiBaseUrl}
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
            void Promise.resolve()
              .then(async () => {
                if (!request) {
                  throw new Error('Authing login is not ready');
                }
                await saveNativeAuthingSession(request);
                return promptAsync();
              })
              .catch((startLoginError) => {
                setError(
                  startLoginError instanceof Error
                    ? startLoginError.message
                    : 'Authing login failed',
                );
              });
          }}
        />
      </View>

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
        <Text style={{ fontSize: 17, fontWeight: '700', color: '#17202A' }}>
          Android device test
        </Text>
        <Text style={{ color: '#65748B', lineHeight: 20 }}>
          The API URL is loaded from the current Expo config. Override it only when testing
          against a different backend.
        </Text>
        <TextInput
          value={apiBaseUrlInput}
          onChangeText={setApiBaseUrlInput}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="Backend API base URL"
          style={{
            minHeight: 44,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: '#D8DEE8',
            backgroundColor: '#FFFFFF',
            paddingHorizontal: 12,
          }}
        />
        <TextInput
          value={developmentToken}
          onChangeText={setDevelopmentToken}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          placeholder="Local development token"
          style={{
            minHeight: 44,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: '#D8DEE8',
            backgroundColor: '#FFFFFF',
            paddingHorizontal: 12,
          }}
        />
        <ActionButton
          label="Use development token"
          disabled={!apiBaseUrlInput.trim() || !developmentToken.trim()}
          onPress={() => {
            setError(null);
            void setApiBaseUrl(apiBaseUrlInput.trim())
              .then(() => setAccessToken(developmentToken.trim()))
              .then(() => router.replace('/(tabs)'))
              .catch((developmentLoginError) => {
                setError(
                  developmentLoginError instanceof Error
                    ? developmentLoginError.message
                    : 'Development login failed',
                );
              });
          }}
        />
        <ActionButton
          label="Reset API URL"
          variant="secondary"
          onPress={() => {
            setError(null);
            void resetApiBaseUrl().catch((resetError) => {
              setError(resetError instanceof Error ? resetError.message : 'Reset API URL failed');
            });
          }}
        />
      </View>
    </Screen>
  );
}
