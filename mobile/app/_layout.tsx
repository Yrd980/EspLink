import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TamaguiProvider } from 'tamagui';
import tamaguiConfig from '../tamagui.config';
import { useAppConfigStore } from '@/store/app-config';
import { useSessionStore } from '@/store/session';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 20_000,
    },
  },
});

export default function RootLayout() {
  const configHydrated = useAppConfigStore((state) => state.hydrated);
  const hydrateConfig = useAppConfigStore((state) => state.hydrate);
  const hydrated = useSessionStore((state) => state.hydrated);
  const hydrate = useSessionStore((state) => state.hydrate);

  useEffect(() => {
    void hydrateConfig();
    void hydrate();
  }, [hydrate, hydrateConfig]);

  if (!configHydrated || !hydrated) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="auth/login" />
          <Stack.Screen name="devices/[id]" options={{ headerShown: true, title: 'Device' }} />
          <Stack.Screen name="devices/provision" options={{ headerShown: true, title: 'Provision' }} />
          <Stack.Screen name="cases/[slug]" options={{ headerShown: true, title: 'Case' }} />
          <Stack.Screen name="mall/[slug]" options={{ headerShown: true, title: 'Recommendation' }} />
        </Stack>
      </QueryClientProvider>
    </TamaguiProvider>
  );
}
