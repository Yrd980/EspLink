import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { DataState, ErrorState } from '@/components/DataState';
import { EntityCard } from '@/components/EntityCard';
import { Screen } from '@/components/Screen';
import { StatusPill } from '@/components/StatusPill';
import { useOtaReleases } from '@/features/ota/queries';

export default function OtaScreen() {
  const otaQuery = useOtaReleases();

  if (otaQuery.isLoading) {
    return (
      <Screen scroll={false}>
        <ActivityIndicator />
      </Screen>
    );
  }

  return (
    <Screen title="OTA" subtitle="Published firmware releases." scroll={false}>
      {otaQuery.isError ? <ErrorState error={otaQuery.error} onRetry={() => void otaQuery.refetch()} /> : null}
      <ScrollView
        refreshControl={<RefreshControl refreshing={otaQuery.isRefetching} onRefresh={otaQuery.refetch} />}
        contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
      >
        {otaQuery.data?.items.length ? (
          otaQuery.data.items.map((release) => (
            <EntityCard
              key={release.id}
              title={release.version}
              subtitle={`${release.boardType} / ${release.releaseChannel}`}
              meta={release.publishedAt ? `Published ${new Date(release.publishedAt).toLocaleString()}` : null}
            >
              <View style={{ gap: 8 }}>
                <StatusPill label={release.lifecycleStatus} tone="success" />
                {release.releaseNotes ? (
                  <Text style={{ color: '#65748B', lineHeight: 20 }}>{release.releaseNotes}</Text>
                ) : null}
              </View>
            </EntityCard>
          ))
        ) : (
          <DataState title="No published firmware releases" />
        )}
      </ScrollView>
    </Screen>
  );
}
