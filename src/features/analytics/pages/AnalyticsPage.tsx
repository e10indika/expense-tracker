import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Box, Card, CardContent, Grid, Stack, Typography } from '@mui/material';
import PaymentsIcon from '@mui/icons-material/PaymentsOutlined';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLongOutlined';
import BoltOutlinedIcon from '@mui/icons-material/BoltOutlined';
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
  useAnalyticsByItem,
  useAnalyticsByPaymentMethod,
  useAnalyticsByTime,
  useAnalyticsTotals,
} from '../hooks/useAnalytics';
import { DrilldownDialog } from '@/features/drilldown/components/DrilldownDialog';
import type { DrilldownSelection } from '@/features/drilldown/selection';
import { useCategoryMap } from '@/features/categories/hooks/useCategories';
import { usePaymentMethodMap } from '@/features/paymentMethods/hooks/usePaymentMethods';
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter';
import { useSettings } from '@/hooks/useSettings';
import { formatDisplayDate } from '@/utils/date';
import { bucketLabel, cumulate, runningDailyAverage } from '@/utils/timeBuckets';
import type { TimeGranularity } from '@/repositories';

const TOP_ITEM_LIMIT = 12;
const DRILL_HINT = 'Click for details';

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
  const [selection, setSelection] = useState<DrilldownSelection | null>(null);
  const categoryMap = useCategoryMap();
  const paymentMethodMap = usePaymentMethodMap();
  const formatValue = useCurrencyFormatter();
  const { data: settings } = useSettings();
  const includeSkipped = settings?.includeExcludedInAnalysis === true;

  const filter = useMemo(
    () => ({ ...toAnalyticsFilter(filterState), includeSkipped }),
    [filterState, includeSkipped],
  );
  const granularity = filterState.granularity;
  const range = resolveRange(filterState);

  const totalsQuery = useAnalyticsTotals(filter);
  const byCategoryQuery = useAnalyticsByCategory(filter);
  const byPaymentQuery = useAnalyticsByPaymentMethod(filter);
  const byItemQuery = useAnalyticsByItem(filter, TOP_ITEM_LIMIT);
  const byTimeQuery = useAnalyticsByTime(filter, granularity);
  const byDayQuery = useAnalyticsByTime(filter, 'day');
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
    () => categoryPie.map((d) => ({ id: d.id, label: d.label, value: d.value, color: d.color })),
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
    () => paymentPie.map((d) => ({ id: d.id, label: d.label, value: d.value, color: d.color })),
    [paymentPie],
  );

  const itemBars = useMemo<BarDatum[]>(
    () =>
      (byItemQuery.data ?? []).map((entry, index) => ({
        id: entry.item,
        label: entry.item,
        value: entry.total,
        color: seriesColor(index),
      })),
    [byItemQuery.data],
  );

  const trendSeries = useMemo<TimeSeriesDatum[]>(
    () =>
      (byTimeQuery.data ?? []).map((bucket) => ({
        id: bucket.key,
        label: bucketLabel(bucket.key, granularity),
        value: bucket.total,
      })),
    [byTimeQuery.data, granularity],
  );

  const cumulativeSeries = useMemo<TimeSeriesDatum[]>(
    () =>
      cumulate(byTimeQuery.data ?? []).map((bucket) => ({
        id: bucket.key,
        label: bucketLabel(bucket.key, granularity),
        value: bucket.total,
      })),
    [byTimeQuery.data, granularity],
  );

  const averageDailySeries = useMemo<TimeSeriesDatum[]>(
    () =>
      runningDailyAverage(byDayQuery.data ?? []).map((bucket) => ({
        id: bucket.key,
        label: bucketLabel(bucket.key, 'day'),
        value: bucket.total,
      })),
    [byDayQuery.data],
  );

  const monthlyBars = useMemo<BarDatum[]>(
    () =>
      (byMonthQuery.data ?? []).map((bucket) => ({
        id: bucket.key,
        label: bucketLabel(bucket.key, 'month'),
        value: bucket.total,
      })),
    [byMonthQuery.data],
  );

  const selectPeriod = (datum: { id?: string; label: string }, unit: TimeGranularity) => {
    if (!datum.id) return;
    setSelection({
      kind: 'period',
      label: datum.label,
      periodKey: datum.id,
      granularity: unit,
    });
  };

  const totals = totalsQuery.data;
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
                  {totals.oneTimeTotal > 0 ? (
                    <SummaryTile
                      icon={<BoltOutlinedIcon />}
                      label="One-time spend"
                      value={formatValue(totals.oneTimeTotal)}
                      color="#F59E0B"
                    />
                  ) : null}
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  {rangeLabel}
                </Typography>
              </Stack>
            </CardContent>
          </Card>

          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 6 }}>
              <ChartCard
                title="Expense by category"
                subtitle={DRILL_HINT}
                isEmpty={categoryPie.length === 0}
              >
                <CategoryPieChart
                  data={categoryPie}
                  formatValue={formatValue}
                  onSelect={(datum) =>
                    setSelection({ kind: 'category', label: datum.label, categoryId: datum.id })
                  }
                />
              </ChartCard>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <ChartCard
                title="Expense by payment method"
                subtitle={DRILL_HINT}
                isEmpty={paymentPie.length === 0}
              >
                <CategoryPieChart
                  data={paymentPie}
                  formatValue={formatValue}
                  onSelect={(datum) =>
                    setSelection({
                      kind: 'paymentMethod',
                      label: datum.label,
                      paymentMethodId: datum.id,
                    })
                  }
                />
              </ChartCard>
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <ChartCard
                title="Totals by category"
                subtitle={DRILL_HINT}
                isEmpty={categoryBars.length === 0}
              >
                <BreakdownBarChart
                  data={categoryBars}
                  formatValue={formatValue}
                  layout="vertical"
                  onSelect={(datum) =>
                    datum.id
                      ? setSelection({
                          kind: 'category',
                          label: datum.label,
                          categoryId: datum.id,
                        })
                      : undefined
                  }
                />
              </ChartCard>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <ChartCard
                title="Totals by payment method"
                subtitle={DRILL_HINT}
                isEmpty={paymentBars.length === 0}
              >
                <BreakdownBarChart
                  data={paymentBars}
                  formatValue={formatValue}
                  layout="vertical"
                  onSelect={(datum) =>
                    datum.id
                      ? setSelection({
                          kind: 'paymentMethod',
                          label: datum.label,
                          paymentMethodId: datum.id,
                        })
                      : undefined
                  }
                />
              </ChartCard>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <ChartCard
                title={`Top ${TOP_ITEM_LIMIT} items`}
                subtitle={DRILL_HINT}
                height={{ xs: 320, md: 400 }}
                isEmpty={itemBars.length === 0}
              >
                <BreakdownBarChart
                  data={itemBars}
                  formatValue={formatValue}
                  layout="vertical"
                  onSelect={(datum) =>
                    datum.id
                      ? setSelection({ kind: 'item', label: datum.label, item: datum.id })
                      : undefined
                  }
                />
              </ChartCard>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <ChartCard
                title="Spending over time"
                subtitle={`Grouped by ${granularity} · ${DRILL_HINT.toLowerCase()}`}
                height={{ xs: 280, md: 320 }}
                isEmpty={trendSeries.length === 0}
              >
                <TimeSeriesChart
                  data={trendSeries}
                  formatValue={formatValue}
                  variant="line"
                  onSelect={(datum) => selectPeriod(datum, granularity)}
                />
              </ChartCard>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <ChartCard
                title="Cumulative spend"
                subtitle={`Running total by ${granularity} · ${DRILL_HINT.toLowerCase()}`}
                height={{ xs: 280, md: 320 }}
                isEmpty={cumulativeSeries.length === 0}
              >
                <TimeSeriesChart
                  data={cumulativeSeries}
                  formatValue={formatValue}
                  variant="area"
                  seriesName="Cumulative"
                  onSelect={(datum) => selectPeriod(datum, granularity)}
                />
              </ChartCard>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <ChartCard
                title="Running daily average"
                subtitle={`Cumulative spend ÷ days elapsed from range start · ${DRILL_HINT.toLowerCase()}`}
                height={{ xs: 280, md: 320 }}
                isEmpty={averageDailySeries.length === 0}
              >
                <TimeSeriesChart
                  data={averageDailySeries}
                  formatValue={formatValue}
                  variant="line"
                  seriesName="Daily average"
                  onSelect={(datum) => selectPeriod(datum, 'day')}
                />
              </ChartCard>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <ChartCard
                title="Monthly totals"
                subtitle={DRILL_HINT}
                height={{ xs: 260, md: 300 }}
                isEmpty={monthlyBars.length === 0}
              >
                <BreakdownBarChart
                  data={monthlyBars}
                  formatValue={formatValue}
                  onSelect={(datum) => selectPeriod(datum, 'month')}
                />
              </ChartCard>
            </Grid>
          </Grid>
        </>
      )}

      <DrilldownDialog
        open={selection !== null}
        filter={filter}
        range={range}
        selection={selection}
        onClose={() => setSelection(null)}
      />
    </PageContainer>
  );
}

export default AnalyticsPage;
