import { useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import { useRepositories } from '@/hooks/useRepositories';
import { queryKeys } from '@/lib/queryKeys';
import type { DashboardStats } from '@/repositories';

export function useDashboardStats(): UseQueryResult<DashboardStats> {
  const { analytics } = useRepositories();
  return useQuery({
    queryKey: queryKeys.dashboard.stats,
    queryFn: () => analytics.getDashboardStats(),
  });
}
