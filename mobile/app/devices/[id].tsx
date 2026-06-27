import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Text, View } from 'react-native';
import { DataState, ErrorState } from '@/components/DataState';
import { EntityCard } from '@/components/EntityCard';
import { Screen } from '@/components/Screen';
import { StatusPill } from '@/components/StatusPill';
import { useRequireSession } from '@/features/auth/useRequireSession';
import { useDevice } from '@/features/devices/queries';

export default function DeviceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const accessToken = useRequireSession();
  const deviceQuery = useDevice(accessToken, id);

  if (!accessToken) {
    return null;
  }

  if (deviceQuery.isLoading) {
    return (
      <Screen scroll={false}>
        <ActivityIndicator />
      </Screen>
    );
  }

  if (deviceQuery.isError) {
    return (
      <Screen title="Device">
        <ErrorState error={deviceQuery.error} onRetry={() => void deviceQuery.refetch()} />
      </Screen>
    );
  }

  const detail = deviceQuery.data;

  if (!detail) {
    return (
      <Screen title="Device">
        <DataState title="Device not found" />
      </Screen>
    );
  }

  return (
    <Screen title={detail.device.displayName ?? detail.device.hardwareId}>
      <EntityCard
        title="Runtime"
        subtitle={[detail.device.boardType, detail.device.firmwareVersion].filter(Boolean).join(' / ')}
        meta={detail.device.lastSeenAt ? `Last seen ${new Date(detail.device.lastSeenAt).toLocaleString()}` : null}
      >
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <StatusPill
            label={detail.device.isOnline ? 'online' : 'offline'}
            tone={detail.device.isOnline ? 'success' : 'neutral'}
          />
          {detail.activeCase ? <StatusPill label={`case ${detail.activeCase.version}`} /> : null}
        </View>
      </EntityCard>

      <EntityCard
        title="Capabilities"
        subtitle={detail.capabilitySummary.supportedCapabilities.join(', ') || 'No reported capabilities'}
      >
        <Text style={{ color: '#65748B', lineHeight: 20 }}>
          Board: {detail.capabilitySummary.boardType ?? 'unknown'}
        </Text>
        <Text style={{ color: '#65748B', lineHeight: 20 }}>
          Firmware: {detail.capabilitySummary.firmwareVersion ?? 'unknown'}
        </Text>
      </EntityCard>

      {detail.activeCase ? (
        <EntityCard
          title="Active case"
          subtitle={detail.activeCase.title}
          meta={`Version ${detail.activeCase.version}`}
        />
      ) : (
        <DataState
          title="No active case"
          description="Deploy a compatible published case to update this device content."
        />
      )}
    </Screen>
  );
}
