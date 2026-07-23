import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Box, Card, CardContent, Grid, Stack, Typography } from '@mui/material';
import PaymentsIcon from '@mui/icons-material/PaymentsOutlined';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLongOutlined';
import { PageContainer } from '@/components/layout/PageContainer';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { ChartCard } from '@/charts/ChartCard';
import { CategoryPieChart } from '@/charts/CategoryPieChart';
import type { PieDatum } from '@/charts/CategoryPieChart';
import { BreakdownBarChart } from '@/charts/BreakdownBarChart';
import type { BarDatum } from '@/charts/BreakdownBarChart';
import { TimeSeriesChart } from '@/charts/TimeSeriesChart';
import type { TimeSeriesDatum } from '@/charts/TimeSeriesChart';
import { seriesColor } from '@/charts/palette';
import { AnalyticsFilterBar } from '../components/AnalyticsFilterBar';
import {
  createDefaultFilterState,
  resolveRange,
  toAnalyticsFilter,
} from '../filterState';
import type { AnalyticsFilterState } from '../filterState';
import {
  useAnalyticsByCategory,
  useAnalyticsByPaymentMethod,
  useAnalyticsByTime,
  useAnalyticsTotals,
} from '../hooks/useAnalytics';
import { useCategoryMap } from '@/features/categories/hooks/useCategories';
import { usePaymentMethodMap } from '@/features/paymentMethods/hooks/usePaymentMethods';
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter';
import { formatDisplayDate } from '@/utils/date';
import type { TimeGranularity } from '@/repositories';

const timeLabel = (key: string, granularity: TimeGranularity): string => {
  switch (granularity) {
    case 'day':
      return formatDisplayDate(key, 'MMM d');
    case 'week':
      return formatDisplayDate(key, 'MMM d');
    case 'month':
      return formatDisplayDate(`${key}-01`, 'MMM yyyy');
    case 'year':
      return key;
  }
};

interface SummaryTileProps {
  icon: ReactNode;
  label: string;
  value: string;
  color: string;
}

function SummaryTile({ icon, label, value, color }: SummaryTileProps) {
  return (
    <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
      <Box
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 48,
          height: 48,
          borderRadius: 2.5,
          color,
          bgcolor: `${color}1A`,
          flexShrink: 0,
        }}
      >
        {icon}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="overline" color="text.secondary" noWrap>
          {label}
        </Typography>
        <Typography variant="h4" sx={{ lineHeight: 1.2 }} noWrap>
          {value}
        </Typography>
      </Box>
    </Stack>
  );
}

export function AnalyticsPage() {
  const [filterState, setFilterState] = useState<AnalyticsFilterState>(createDefaultFilterState);
  const categoryMap = useCategoryMap();
  const paymentMethodMap = usePaymentMethodMap();
  const formatValue = useCurrencyFormatter();

  const filter = useMemo(() => toAnalyticsFilter(filterState), [filterState]);
  const granularity = filterState.granularity;

  const totalsQuery = useAnalyticsTotals(filter);
  const byCategoryQuery = useAnalyticsByCategory(filter);
  const byPaymentQuery = useAnalyticsByPaymentMethod(filter);
  const byTimeQuery = useAnalyticsByTime(filter, granularity);
  const byMonthQuery = useAnalyticsByTime(filter, 'month');

  const categoryPie = useMemo<PieDatum[]>(
    () =>
      (byCategoryQuery.data ?? []).map((entry, index) => {
        const category = categoryMap.get(entry.categoryId);
        return {
          id: entry.categoryId,
          label: category?.name ?? 'Unknown',
          value: entry.total,
          color: category?.color ?? seriesColor(index),
        };
      }),
    [byCategoryQuery.data, categoryMap],
  );

  const categoryBars = useMemo<BarDatum[]>(
    () => categoryPie.map((d) => ({ label: d.label, value: d.value, color: d.color })),
    [categoryPie],
  );

  const paymentPie = useMemo<PieDatum[]>(
    () =>
      (byPaymentQuery.data ?? []).map((entry, index) => {
        const method = paymentMethodMap.get(entry.paymentMethodId);
        return {
          id: entry.paymentMethodId,
          label: method?.name ?? 'Unknown',
          value: entry.total,
          color: method?.color ?? seriesColor(index),
        };
      }),
    [byPaymentQuery.data, paymentMethodMap],
  );

  const paymentBars = useMemo<BarDatum[]>(
    () => paymentPie.map((d) => ({ label: d.label, value: d.value, color: d.color })),
    [paymentPie],
  );

  const trendSeries = useMemo<TimeSeriesDatum[]>(
    () =>
      (byTimeQuery.data ?? []).map((bucket) => ({
        label: timeLabel(bucket.key, granularity),
        value: bucket.total,
      })),
    [byTimeQuery.data, granularity],
  );

  const monthlyBars = useMemo<BarDatum[]>(
    () =>
      (byMonthQuery.data ?? []).map((bucket) => ({
        label: timeLabel(bucket.key, 'month'),
        value: bucket.total,
      })),
    [byMonthQuery.data],
  );

  const totals = totalsQuery.data;
  const range = resolveRange(filterState);
  const rangeLabel = `${formatDisplayDate(range.from, 'MMM d, yyyy')} – ${formatDisplayDate(
    range.to,
    'MMM d, yyyy',
  )}`;

  return (
    <PageContainer title="Analytics" subtitle="Understand your spending patterns">
      <AnalyticsFilterBar value={filterState} onChange={setFilterState} />

      {totalsQuery.isError ? (
        <ErrorState
          message={totalsQuery.error instanceof Error ? totalsQuery.error.message : undefined}
          onRetry={() => void totalsQuery.refetch()}
        />
      ) : totalsQuery.isLoading || !totals ? (
        <LoadingState label="Crunching your numbers…" />
      ) : (
        <>
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={3}
                sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between' }}
              >
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={4}>
                  <SummaryTile
                    icon={<PaymentsIcon />}
                    label="Total spend"
                    value={formatValue(totals.total)}
                    color="#6366F1"
                  />
                  <SummaryTile
                    icon={<ReceiptLongIcon />}
                    label="Expenses"
                    value={String(totals.count)}
                    color="#0EA5E9"
                  />
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  {rangeLabel}
                </Typography>
              </Stack>
            </CardContent>
          </Card>

          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 6 }}>
              <ChartCard title="Expense by category" isEmpty={categoryPie.length === 0}>
                <CategoryPieChart data={categoryPie} formatValue={formatValue} />
              </ChartCard>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <ChartCard title="Expense by payment method" isEmpty={paymentPie.length === 0}>
                <CategoryPieChart data={paymentPie} formatValue={formatValue} />
              </ChartCard>
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <ChartCard title="Totals by category" isEmpty={categoryBars.length === 0}>
                <BreakdownBarChart
                  data={categoryBars}
                  formatValue={formatValue}
                  layout="vertical"
                />
              </ChartCard>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <ChartCard title="Totals by payment method" isEmpty={paymentBars.length === 0}>
                <BreakdownBarChart data={paymentBars} formatValue={formatValue} layout="vertical" />
              </ChartCard>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <ChartCard
                title="Spending over time"
                subtitle={`Grouped by ${granularity}`}
                height={{ xs: 280, md: 320 }}
                isEmpty={trendSeries.length === 0}
              >
                <TimeSeriesChart data={trendSeries} formatValue={formatValue} variant="line" />
              </ChartCard>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <ChartCard
                title="Monthly totals"
                height={{ xs: 260, md: 300 }}
                isEmpty={monthlyBars.length === 0}
              >
                <BreakdownBarChart data={monthlyBars} formatValue={formatValue} />
              </ChartCard>
            </Grid>
          </Grid>
        </>
      )}
    </PageContainer>
  );
}

export default AnalyticsPage;
