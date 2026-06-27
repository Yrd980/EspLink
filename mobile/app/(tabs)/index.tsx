import { useRouter } from 'expo-router';
import { ActivityIndicator, RefreshControl, ScrollView, View } from 'react-native';
import { ActionButton } from '@/components/ActionButton';
import { DataState, ErrorState } from '@/components/DataState';
import { EntityCard } from '@/components/EntityCard';
import { Screen } from '@/components/Screen';
import { StatusPill } from '@/components/StatusPill';
import { useRequireSession } from '@/features/auth/useRequireSession';
import { useDevices } from '@/features/devices/queries';

export default function DevicesScreen() {
  const router = useRouter();
  const accessToken = useRequireSession();
  const devicesQuery = useDevices(accessToken);

  if (!accessToken) {
    return null;
  }

  if (devicesQuery.isLoading) {
    return (
      <Screen scroll={false}>
        <ActivityIndicator />
      </Screen>
    );
  }

  return (
    <Screen
      title="Devices"
      subtitle="Your bound ESP32 devices."
      scroll={false}
    >
      <ActionButton label="Provision and bind device" onPress={() => router.push('/devices/provision')} />
      {devicesQuery.isError ? (
        <ErrorState error={devicesQuery.error} onRetry={() => void devicesQuery.refetch()} />
      ) : null}
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={devicesQuery.isRefetching} onRefresh={devicesQuery.refetch} />
        }
        contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
      >
        {devicesQuery.data?.items.length ? (
          devicesQuery.data.items.map((device) => (
            <EntityCard
              key={device.id}
              title={device.displayName ?? device.hardwareId}
              subtitle={[device.boardType, device.firmwareVersion].filter(Boolean).join(' / ')}
              meta={device.lastSeenAt ? `Last seen ${new Date(device.lastSeenAt).toLocaleString()}` : null}
              onPress={() => router.push(`/devices/${device.id}`)}
            >
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                <StatusPill
                  label={device.isOnline ? 'online' : 'offline'}
                  tone={device.isOnline ? 'success' : 'neutral'}
                />
                {device.activeCaseVersionId ? <StatusPill label="active case" /> : null}
              </View>
            </EntityCard>
          ))
        ) : (
          <DataState
            title="No bound devices"
            description="Start provisioning to add a device."
          />
        )}
      </ScrollView>
    </Screen>
  );
}
