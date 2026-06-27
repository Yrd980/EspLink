import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Image, Linking, Text, View } from 'react-native';
import { ActionButton } from '@/components/ActionButton';
import { DataState, ErrorState } from '@/components/DataState';
import { EntityCard } from '@/components/EntityCard';
import { Screen } from '@/components/Screen';
import { StatusPill } from '@/components/StatusPill';
import { useMallRecommendation } from '@/features/mall/queries';

export default function MallRecommendationDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const recommendationQuery = useMallRecommendation(slug);

  if (recommendationQuery.isLoading) {
    return (
      <Screen scroll={false}>
        <ActivityIndicator />
      </Screen>
    );
  }

  if (recommendationQuery.isError) {
    return (
      <Screen title="Recommendation">
        <ErrorState error={recommendationQuery.error} onRetry={() => void recommendationQuery.refetch()} />
      </Screen>
    );
  }

  const item = recommendationQuery.data?.recommendation;

  if (!item) {
    return (
      <Screen title="Recommendation">
        <DataState title="Recommendation not found" />
      </Screen>
    );
  }

  return (
    <Screen title={item.title} subtitle={item.description ?? undefined}>
      {item.image?.url ? (
        <Image
          source={{ uri: item.image.url }}
          style={{ width: '100%', aspectRatio: 1.7, borderRadius: 8, backgroundColor: '#D8DEE8' }}
          resizeMode="cover"
        />
      ) : null}

      <EntityCard title="CTA" subtitle={item.cta.value}>
        <View style={{ gap: 10 }}>
          <StatusPill label={item.cta.type} />
          {item.cta.type === 'external_url' ? (
            <ActionButton
              label="Open external link"
              onPress={() => {
                void Linking.openURL(item.cta.value);
              }}
            />
          ) : null}
          {item.cta.type === 'contact_text' ? (
            <Text selectable style={{ color: '#17202A', lineHeight: 20 }}>
              {item.cta.value}
            </Text>
          ) : null}
          {item.cta.type === 'contact_qr' ? (
            <Image
              source={{ uri: item.cta.value }}
              style={{ width: '100%', aspectRatio: 1, borderRadius: 8, backgroundColor: '#D8DEE8' }}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </EntityCard>
    </Screen>
  );
}
