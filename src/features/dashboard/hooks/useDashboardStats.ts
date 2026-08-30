import { useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import { useRepositories } from '@/hooks/useRepositories';
import { useSettings } from '@/hooks/useSettings';
import { queryKeys } from '@/lib/queryKeys';
import type { DashboardStats } from '@/repositories';

export function useDashboardStats(): UseQueryResult<DashboardStats> {
  const { analytics } = useRepositories();
  const { data: settings } = useSettings();
  const includeSkipped = settings?.includeExcludedInAnalysis === true;
  return useQuery({
    queryKey: queryKeys.dashboard.stats(includeSkipped),
    queryFn: () => analytics.getDashboardStats(includeSkipped),
  });
}
