import { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  List,
  ListItemButton,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { AppIcon } from '@/components/common/AppIcon';
import { TimeSeriesChart } from '@/charts/TimeSeriesChart';
import type { TimeSeriesDatum } from '@/charts/TimeSeriesChart';
import { useAnalyticsExpenses } from '@/features/analytics/hooks/useAnalytics';
import { useCategoryMap } from '@/features/categories/hooks/useCategories';
import { usePaymentMethodMap } from '@/features/paymentMethods/hooks/usePaymentMethods';
import { useExpenseDialog } from '@/features/expenses/context/ExpenseDialogProvider';
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter';
import { formatDisplayDate } from '@/utils/date';
import { roundMoney, sumMoney } from '@/utils/money';
import { bucketize, bucketLabel, cumulate, granularityForSpan } from '@/utils/timeBuckets';
import type { Expense } from '@/models/expense';
import type { AnalyticsFilter, TimeBucket, TimeGranularity } from '@/repositories';
import { SELECTION_KIND_LABELS, matchesSelection, selectionRange } from '../selection';
import type { DrilldownSelection } from '../selection';

type Metric = 'amount' | 'qty';

const QTY_PRECISION = 3;

interface DrilldownDialogProps {
  open: boolean;
  // Base filter of the host view; the drill-down always stays inside it.
  filter: AnalyticsFilter;
  range: { from: string; to: string };
  selection: DrilldownSelection | null;
  onClose: () => void;
}

interface StatProps {
  label: string;
  value: string;
}

function Stat({ label, value }: StatProps) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="overline" color="text.secondary" noWrap>
        {label}
      </Typography>
      <Typography variant="h6" sx={{ lineHeight: 1.2 }} noWrap>
        {value}
      </Typography>
    </Box>
  );
}

const toSeries = (buckets: TimeBucket[], granularity: TimeGranularity): TimeSeriesDatum[] =>
  buckets.map((bucket) => ({
    id: bucket.key,
    label: bucketLabel(bucket.key, granularity),
    value: bucket.total,
  }));

const byDateDesc = (a: Expense, b: Expense): number => {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return b.createdAt - a.createdAt;
};

export function DrilldownDialog({
  open,
  filter,
  range,
  selection,
  onClose,
}: DrilldownDialogProps) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [metric, setMetric] = useState<Metric>('amount');
  // Retained so the content doesn't blank out while the dialog fades away.
  const [shown, setShown] = useState<DrilldownSelection | null>(selection);
  if (selection !== null && selection !== shown) setShown(selection);
  const active = selection ?? shown;
  const formatAmount = useCurrencyFormatter();
  const categoryMap = useCategoryMap();
  const paymentMethodMap = usePaymentMethodMap();
  const { openView } = useExpenseDialog();

  const { data, isLoading, isError, error, refetch } = useAnalyticsExpenses(filter, open);

  const rows = useMemo(() => {
    if (!active) return [];
    return (data ?? []).filter((expense) => matchesSelection(expense, active)).sort(byDateDesc);
  }, [data, active]);

  const chartRange = useMemo(
    () => (active ? selectionRange(active, range) : range),
    [active, range],
  );

  const granularity = granularityForSpan(chartRange.from, chartRange.to);

  const hasQty = useMemo(
    () => rows.some((expense) => typeof expense.qty === 'number' && Number.isFinite(expense.qty)),
    [rows],
  );
  const activeMetric: Metric = metric === 'qty' && !hasQty ? 'amount' : metric;

  const buckets = useMemo(
    () =>
      bucketize(
        rows,
        granularity,
        chartRange.from,
        chartRange.to,
        activeMetric === 'amount' ? (e) => e.amount : (e) => e.qty ?? 0,
        activeMetric === 'amount' ? 2 : QTY_PRECISION,
      ),
    [rows, granularity, chartRange.from, chartRange.to, activeMetric],
  );

  const series = useMemo<TimeSeriesDatum[]>(
    () => toSeries(buckets, granularity),
    [buckets, granularity],
  );

  const cumulativeSeries = useMemo<TimeSeriesDatum[]>(
    () => toSeries(cumulate(buckets, activeMetric === 'amount' ? 2 : QTY_PRECISION), granularity),
    [buckets, granularity, activeMetric],
  );

  const stats = useMemo(() => {
    const total = sumMoney(rows.map((expense) => expense.amount));
    const largest = rows.reduce((max, expense) => Math.max(max, expense.amount), 0);
    const qtys = rows
      .map((expense) => expense.qty)
      .filter((qty): qty is number => typeof qty === 'number' && Number.isFinite(qty));
    return {
      total,
      count: rows.length,
      average: rows.length > 0 ? roundMoney(total / rows.length) : 0,
      largest,
      qty: qtys.length > 0 ? roundMoney(sumMoney(qtys, QTY_PRECISION), QTY_PRECISION) : null,
    };
  }, [rows]);

  const formatMetric = (value: number): string =>
    activeMetric === 'amount' ? formatAmount(value) : String(roundMoney(value, QTY_PRECISION));

  const rangeLabel = `${formatDisplayDate(chartRange.from, 'MMM d, yyyy')} – ${formatDisplayDate(
    chartRange.to,
    'MMM d, yyyy',
  )}`;
  const isFiltered = Boolean(
    (filter.categoryIds && filter.categoryIds.length > 0) ||
      (filter.paymentMethodIds && filter.paymentMethodIds.length > 0) ||
      (filter.stores && filter.stores.length > 0),
  );

  return (
    <Dialog
      open={open && active !== null}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      fullScreen={fullScreen}
      aria-labelledby="drilldown-title"
    >
      <DialogTitle id="drilldown-title" sx={{ pr: 7 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          {active ? (
            <Chip size="small" label={SELECTION_KIND_LABELS[active.kind]} color="primary" />
          ) : null}
          <Typography variant="h6" component="span" sx={{ minWidth: 0 }} noWrap>
            {active?.label ?? ''}
          </Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary">
          {rangeLabel}
          {isFiltered ? ' · within the current filters' : ''}
        </Typography>
        <IconButton
          aria-label="Close details"
          onClick={onClose}
          sx={{ position: 'absolute', right: 8, top: 8 }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        {isError ? (
          <ErrorState
            message={error instanceof Error ? error.message : undefined}
            onRetry={() => void refetch()}
          />
        ) : isLoading ? (
          <LoadingState label="Loading details…" />
        ) : rows.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
            No expenses match this selection.
          </Typography>
        ) : (
          <Stack spacing={2.5}>
            <Stack direction="row" spacing={{ xs: 3, sm: 5 }} sx={{ flexWrap: 'wrap', rowGap: 2 }}>
              <Stat label="Total" value={formatAmount(stats.total)} />
              <Stat label="Expenses" value={String(stats.count)} />
              <Stat label="Average" value={formatAmount(stats.average)} />
              <Stat label="Largest" value={formatAmount(stats.largest)} />
              {stats.qty !== null ? <Stat label="Quantity" value={String(stats.qty)} /> : null}
            </Stack>

            <Divider />

            <Box>
              <Stack
                direction="row"
                spacing={1}
                sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}
              >
                <Typography variant="subtitle2" color="text.secondary">
                  {activeMetric === 'amount' ? 'Spend' : 'Quantity'} by {granularity}
                </Typography>
                {hasQty ? (
                  <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={activeMetric}
                    onChange={(_event, next: Metric | null) => {
                      if (next) setMetric(next);
                    }}
                    aria-label="Chart metric"
                  >
                    <ToggleButton value="amount">Amount</ToggleButton>
                    <ToggleButton value="qty">Qty</ToggleButton>
                  </ToggleButtonGroup>
                ) : null}
              </Stack>
              <Box sx={{ height: { xs: 220, md: 260 } }}>
                <TimeSeriesChart
                  data={series}
                  formatValue={formatMetric}
                  variant="area"
                  seriesName={activeMetric === 'amount' ? 'Total' : 'Qty'}
                />
              </Box>
            </Box>

            <Divider />

            <Box>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
                Cumulative {activeMetric === 'amount' ? 'spend' : 'quantity'}
              </Typography>
              <Box sx={{ height: { xs: 200, md: 240 } }}>
                <TimeSeriesChart
                  data={cumulativeSeries}
                  formatValue={formatMetric}
                  variant="line"
                  seriesName="Cumulative"
                />
              </Box>
            </Box>

            <Divider />

            <Box>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 0.5 }}>
                Expenses ({rows.length})
              </Typography>
              <List dense disablePadding sx={{ maxHeight: 280, overflowY: 'auto' }}>
                {rows.map((expense) => {
                  const category = categoryMap.get(expense.categoryId);
                  const method = paymentMethodMap.get(expense.paymentMethodId);
                  const qtyText =
                    typeof expense.qty === 'number'
                      ? `${expense.qty}${expense.unit ? ` ${expense.unit}` : ''}`
                      : '';
                  const meta = [
                    formatDisplayDate(expense.date, 'MMM d, yyyy'),
                    method?.name,
                    expense.store,
                    qtyText || undefined,
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  return (
                    <ListItemButton
                      key={expense.id}
                      onClick={() => openView(expense)}
                      sx={{ borderRadius: 1, alignItems: 'flex-start', gap: 1.5 }}
                    >
                      {category ? (
                        <Box component="span" sx={{ display: 'inline-flex', pt: 0.5 }}>
                          <AppIcon iconKey={category.icon} size={18} color={category.color} />
                        </Box>
                      ) : null}
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 500 }} noWrap>
                          {expense.item}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" noWrap>
                          {meta}
                        </Typography>
                      </Box>
                      <Typography
                        variant="body2"
                        sx={{ fontWeight: 600, whiteSpace: 'nowrap', pt: 0.25 }}
                      >
                        {formatAmount(expense.amount)}
                      </Typography>
                    </ListItemButton>
                  );
                })}
              </List>
            </Box>
          </Stack>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

export default DrilldownDialog;
