import { useRouter } from 'expo-router';
import { ActivityIndicator, RefreshControl, ScrollView } from 'react-native';
import { DataState, ErrorState } from '@/components/DataState';
import { EntityCard } from '@/components/EntityCard';
import { Screen } from '@/components/Screen';
import { StatusPill } from '@/components/StatusPill';
import { useCases } from '@/features/cases/queries';

export default function CasesScreen() {
  const router = useRouter();
  const casesQuery = useCases();

  if (casesQuery.isLoading) {
    return (
      <Screen scroll={false}>
        <ActivityIndicator />
      </Screen>
    );
  }

  return (
    <Screen title="Cases" subtitle="Device content ready to deploy." scroll={false}>
      {casesQuery.isError ? (
        <ErrorState error={casesQuery.error} onRetry={() => void casesQuery.refetch()} />
      ) : null}
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={casesQuery.isRefetching} onRefresh={casesQuery.refetch} />
        }
        contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
      >
        {casesQuery.data?.items.length ? (
          casesQuery.data.items.map((item) => (
            <EntityCard
              key={item.id}
              title={item.title}
              subtitle={item.summary}
              meta={item.currentVersion ? `Current version ${item.currentVersion}` : null}
              onPress={() => router.push(`/cases/${item.slug}`)}
            >
              {item.compatibilitySummary ? (
                <StatusPill
                  label={
                    item.compatibilitySummary.supportedBoardTypes.length
                      ? item.compatibilitySummary.supportedBoardTypes.join(', ')
                      : 'compatibility guidance'
                  }
                />
              ) : null}
            </EntityCard>
          ))
        ) : (
          <DataState title="No published cases" />
        )}
      </ScrollView>
    </Screen>
  );
}
