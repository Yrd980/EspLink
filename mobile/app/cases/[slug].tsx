import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Image, Text, View } from 'react-native';
import { ActionButton } from '@/components/ActionButton';
import { DataState, ErrorState } from '@/components/DataState';
import { EntityCard } from '@/components/EntityCard';
import { Screen } from '@/components/Screen';
import { StatusPill } from '@/components/StatusPill';
import { useCaseCompatibility, useCaseDetail } from '@/features/cases/queries';
import { useDevices } from '@/features/devices/queries';
import { api } from '@/services/api';
import { useSessionStore } from '@/store/session';

export default function CaseDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const queryClient = useQueryClient();
  const accessToken = useSessionStore((state) => state.accessToken);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const detailQuery = useCaseDetail(slug);
  const devicesQuery = useDevices(accessToken);
  const compatibilityQuery = useCaseCompatibility({
    accessToken,
    slug,
    deviceId: selectedDeviceId,
  });

  const selectedDevice = useMemo(
    () => devicesQuery.data?.items.find((device) => device.id === selectedDeviceId) ?? null,
    [devicesQuery.data?.items, selectedDeviceId],
  );

  const createDeployment = useMutation({
    mutationFn: () => api.createDeployment(accessToken!, selectedDeviceId!, slug),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['deployments'] });
      await queryClient.invalidateQueries({ queryKey: ['devices'] });
    },
  });

  if (detailQuery.isLoading) {
    return (
      <Screen scroll={false}>
        <ActivityIndicator />
      </Screen>
    );
  }

  if (detailQuery.isError) {
    return (
      <Screen title="Case">
        <ErrorState error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
      </Screen>
    );
  }

  const item = detailQuery.data?.case;

  if (!item) {
    return (
      <Screen title="Case">
        <DataState title="Case not found" />
      </Screen>
    );
  }

  const compatibility = compatibilityQuery.data;

  return (
    <Screen title={item.title} subtitle={item.summary ?? undefined}>
      {item.images[0]?.url ? (
        <Image
          source={{ uri: item.images[0].url }}
          style={{ width: '100%', aspectRatio: 1.7, borderRadius: 8, backgroundColor: '#D8DEE8' }}
          resizeMode="cover"
        />
      ) : null}
      <EntityCard
        title="Details"
        subtitle={item.description}
        meta={item.currentVersion ? `Version ${item.currentVersion}` : null}
      >
        {item.recommendedFirmwareVersion ? (
          <StatusPill label={`Recommended firmware ${item.recommendedFirmwareVersion}`} />
        ) : null}
      </EntityCard>

      <EntityCard
        title="Compatibility summary"
        subtitle={
          item.compatibilitySummary
            ? `Boards: ${item.compatibilitySummary.supportedBoardTypes.join(', ') || 'any'}`
            : 'No public compatibility summary'
        }
        meta={
          item.compatibilitySummary?.minimumFirmwareVersion
            ? `Minimum firmware ${item.compatibilitySummary.minimumFirmwareVersion}`
            : null
        }
      >
        {item.compatibilitySummary?.requiredCapabilities.length ? (
          <Text style={{ color: '#65748B', lineHeight: 20 }}>
            Required: {item.compatibilitySummary.requiredCapabilities.join(', ')}
          </Text>
        ) : null}
      </EntityCard>

      {!accessToken ? (
        <DataState
          title="Sign in to deploy"
          description="Choose a bound device after signing in."
        />
      ) : (
        <View style={{ gap: 12 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: '#17202A' }}>Deploy to device</Text>
          {devicesQuery.data?.items.length ? (
            devicesQuery.data.items.map((device) => (
              <EntityCard
                key={device.id}
                title={device.displayName ?? device.hardwareId}
                subtitle={[device.boardType, device.firmwareVersion].filter(Boolean).join(' / ')}
                onPress={() => setSelectedDeviceId(device.id)}
              >
                {selectedDeviceId === device.id ? <StatusPill label="selected" tone="success" /> : null}
              </EntityCard>
            ))
          ) : (
            <DataState title="No owned devices" />
          )}

          {selectedDevice ? (
            <EntityCard title="Backend compatibility" subtitle={selectedDevice.displayName ?? selectedDevice.hardwareId}>
              {compatibilityQuery.isLoading ? <ActivityIndicator /> : null}
              {compatibilityQuery.isError ? <ErrorState error={compatibilityQuery.error} /> : null}
              {compatibility ? (
                <View style={{ gap: 8 }}>
                  <StatusPill
                    label={compatibility.compatible ? 'compatible' : compatibility.reason ?? 'incompatible'}
                    tone={compatibility.compatible ? 'success' : 'danger'}
                  />
                  {compatibility.message ? (
                    <Text style={{ color: '#65748B', lineHeight: 20 }}>{compatibility.message}</Text>
                  ) : null}
                </View>
              ) : null}
            </EntityCard>
          ) : null}

          <ActionButton
            label="Create deployment"
            disabled={!compatibility?.compatible || !selectedDeviceId}
            loading={createDeployment.isPending}
            onPress={() => createDeployment.mutate()}
          />
          {createDeployment.isSuccess ? (
            <DataState title="Deployment queued" description="The backend will let the device execute the task." />
          ) : null}
          {createDeployment.isError ? <ErrorState error={createDeployment.error} /> : null}
        </View>
      )}
    </Screen>
  );
}
