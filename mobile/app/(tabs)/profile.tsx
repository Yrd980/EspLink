import { useRouter } from 'expo-router';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { ActionButton } from '@/components/ActionButton';
import { DataState, ErrorState } from '@/components/DataState';
import { EntityCard } from '@/components/EntityCard';
import { Screen } from '@/components/Screen';
import { StatusPill } from '@/components/StatusPill';
import { useMe } from '@/features/auth/useMe';
import { useRequireSession } from '@/features/auth/useRequireSession';
import { useDeployments } from '@/features/deployments/queries';
import { mobileConfig } from '@/services/config';
import { useAppConfigStore } from '@/store/app-config';
import { useSessionStore } from '@/store/session';

function deploymentTone(status: string) {
  if (status === 'succeeded') {
    return 'success' as const;
  }
  if (status === 'failed') {
    return 'danger' as const;
  }
  return 'warning' as const;
}

export default function ProfileScreen() {
  const router = useRouter();
  const accessToken = useRequireSession();
  const apiBaseUrl = useAppConfigStore((state) => state.apiBaseUrl);
  const signOut = useSessionStore((state) => state.signOut);
  const meQuery = useMe();
  const deploymentsQuery = useDeployments(accessToken);

  if (!accessToken) {
    return null;
  }

  if (meQuery.isLoading) {
    return (
      <Screen scroll={false}>
        <ActivityIndicator />
      </Screen>
    );
  }

  return (
    <Screen title="Profile" subtitle="Account, session, and deployment history." scroll={false}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={meQuery.isRefetching || deploymentsQuery.isRefetching}
            onRefresh={() => {
              void meQuery.refetch();
              void deploymentsQuery.refetch();
            }}
          />
        }
        contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
      >
        {meQuery.isError ? <ErrorState error={meQuery.error} onRetry={() => void meQuery.refetch()} /> : null}
        {meQuery.data ? (
          <EntityCard
            title={meQuery.data.user.displayName ?? 'EspLink user'}
            subtitle={meQuery.data.user.id}
            meta={`Authing subject ${meQuery.data.externalIdentity.authingSubject}`}
          />
        ) : null}

        <EntityCard title="Local configuration" subtitle={apiBaseUrl}>
          <Text style={{ color: '#65748B', lineHeight: 20 }}>
            Authing issuer: {mobileConfig.authingIssuer || 'not configured'}
          </Text>
        </EntityCard>

        <View style={{ gap: 10 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: '#17202A' }}>Case deployments</Text>
          {deploymentsQuery.isError ? (
            <ErrorState error={deploymentsQuery.error} onRetry={() => void deploymentsQuery.refetch()} />
          ) : null}
          {deploymentsQuery.data?.items.length ? (
            deploymentsQuery.data.items.map((deployment) => (
              <EntityCard
                key={deployment.id}
                title={deployment.id}
                subtitle={`Device ${deployment.deviceId}`}
                meta={`Queued ${new Date(deployment.queuedAt).toLocaleString()}`}
              >
                <View style={{ gap: 8 }}>
                  <StatusPill label={deployment.status} tone={deploymentTone(deployment.status)} />
                  {deployment.failureReason ? (
                    <Text style={{ color: '#B42318' }}>{deployment.failureReason}</Text>
                  ) : null}
                  {deployment.deviceErrorMessage ? (
                    <Text style={{ color: '#65748B', lineHeight: 20 }}>
                      {deployment.deviceErrorMessage}
                    </Text>
                  ) : null}
                </View>
              </EntityCard>
            ))
          ) : (
            <DataState title="No deployments yet" />
          )}
        </View>

        <ActionButton
          label="Sign out"
          variant="danger"
          onPress={() => {
            void signOut().then(() => router.replace('/auth/login'));
          }}
        />
      </ScrollView>
    </Screen>
  );
}
