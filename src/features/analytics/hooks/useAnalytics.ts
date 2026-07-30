import { useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import { useRepositories } from '@/hooks/useRepositories';
import { queryKeys } from '@/lib/queryKeys';
import type { Expense } from '@/models/expense';
import type {
  AnalyticsFilter,
  CategoryTotal,
  ItemTotal,
  PaymentMethodTotal,
  TimeBucket,
  TimeGranularity,
  Totals,
} from '@/repositories';

export function useAnalyticsTotals(filter: AnalyticsFilter): UseQueryResult<Totals> {
  const { analytics } = useRepositories();
  return useQuery({
    queryKey: queryKeys.analytics.totals(filter),
    queryFn: () => analytics.totals(filter),
    placeholderData: (previous) => previous,
  });
}

export function useAnalyticsByCategory(filter: AnalyticsFilter): UseQueryResult<CategoryTotal[]> {
  const { analytics } = useRepositories();
  return useQuery({
    queryKey: queryKeys.analytics.byCategory(filter),
    queryFn: () => analytics.byCategory(filter),
    placeholderData: (previous) => previous,
  });
}

export function useAnalyticsByPaymentMethod(
  filter: AnalyticsFilter,
): UseQueryResult<PaymentMethodTotal[]> {
  const { analytics } = useRepositories();
  return useQuery({
    queryKey: queryKeys.analytics.byPaymentMethod(filter),
    queryFn: () => analytics.byPaymentMethod(filter),
    placeholderData: (previous) => previous,
  });
}

export function useAnalyticsByItem(
  filter: AnalyticsFilter,
  limit?: number,
): UseQueryResult<ItemTotal[]> {
  const { analytics } = useRepositories();
  return useQuery({
    queryKey: queryKeys.analytics.byItem(filter, limit),
    queryFn: () => analytics.byItem(filter, limit),
    placeholderData: (previous) => previous,
  });
}

// Raw rows behind a filter — used by the drill-down dialog, so it only runs while open.
export function useAnalyticsExpenses(
  filter: AnalyticsFilter,
  enabled = true,
): UseQueryResult<Expense[]> {
  const { analytics } = useRepositories();
  return useQuery({
    queryKey: queryKeys.analytics.expenses(filter),
    queryFn: () => analytics.listExpenses(filter),
    enabled,
    placeholderData: (previous) => previous,
  });
}

export function useAnalyticsByTime(
  filter: AnalyticsFilter,
  granularity: TimeGranularity,
): UseQueryResult<TimeBucket[]> {
  const { analytics } = useRepositories();
  return useQuery({
    queryKey: queryKeys.analytics.byTime(filter, granularity),
    queryFn: () => analytics.byTime(filter, granularity),
    placeholderData: (previous) => previous,
  });
}
