import { useRouter } from 'expo-router';
import { ActivityIndicator, Image, RefreshControl, ScrollView } from 'react-native';
import { DataState, ErrorState } from '@/components/DataState';
import { EntityCard } from '@/components/EntityCard';
import { Screen } from '@/components/Screen';
import { StatusPill } from '@/components/StatusPill';
import { useMallRecommendations } from '@/features/mall/queries';

export default function MallScreen() {
  const router = useRouter();
  const recommendationsQuery = useMallRecommendations();

  if (recommendationsQuery.isLoading) {
    return (
      <Screen scroll={false}>
        <ActivityIndicator />
      </Screen>
    );
  }

  return (
    <Screen
      title="Mall"
      subtitle="Recommended hardware and accessories."
      scroll={false}
    >
      {recommendationsQuery.isError ? (
        <ErrorState error={recommendationsQuery.error} onRetry={() => void recommendationsQuery.refetch()} />
      ) : null}
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={recommendationsQuery.isRefetching}
            onRefresh={recommendationsQuery.refetch}
          />
        }
        contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
      >
        {recommendationsQuery.data?.items.length ? (
          recommendationsQuery.data.items.map((item) => (
            <EntityCard
              key={item.id}
              title={item.title}
              subtitle={item.description}
              meta={item.publishedAt ? `Published ${new Date(item.publishedAt).toLocaleDateString()}` : null}
              onPress={() => router.push(`/mall/${item.slug}`)}
            >
              {item.image?.url ? (
                <Image
                  source={{ uri: item.image.url }}
                  style={{ width: '100%', aspectRatio: 2.1, borderRadius: 8, backgroundColor: '#D8DEE8' }}
                  resizeMode="cover"
                />
              ) : null}
              <StatusPill label={item.cta.type} />
            </EntityCard>
          ))
        ) : (
          <DataState title="No recommendations" />
        )}
      </ScrollView>
    </Screen>
  );
}
