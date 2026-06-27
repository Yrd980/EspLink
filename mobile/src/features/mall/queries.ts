import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';

export function useMallRecommendations() {
  return useQuery({
    queryKey: ['mall-recommendations'],
    queryFn: () => api.mallRecommendations(),
  });
}

export function useMallRecommendation(slug: string) {
  return useQuery({
    queryKey: ['mall-recommendations', slug],
    enabled: Boolean(slug),
    queryFn: () => api.mallRecommendation(slug),
  });
}
