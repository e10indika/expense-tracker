import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Divider,
  Grid,
  Link,
  List,
  ListItemButton,
  Stack,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import TodayIcon from '@mui/icons-material/TodayOutlined';
import DateRangeIcon from '@mui/icons-material/DateRangeOutlined';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonthOutlined';
import EventIcon from '@mui/icons-material/EventOutlined';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import CategoryIcon from '@mui/icons-material/CategoryOutlined';
import PaymentIcon from '@mui/icons-material/PaymentOutlined';
import TrendingUpIcon from '@mui/icons-material/TrendingUpOutlined';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import { PageContainer } from '@/components/layout/PageContainer';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppIcon } from '@/components/common/AppIcon';
import { ChartCard } from '@/charts/ChartCard';
import { BreakdownBarChart } from '@/charts/BreakdownBarChart';
import type { BarDatum } from '@/charts/BreakdownBarChart';
import { TimeSeriesChart } from '@/charts/TimeSeriesChart';
import type { TimeSeriesDatum } from '@/charts/TimeSeriesChart';
import { useExpenseDialog } from '@/features/expenses/context/ExpenseDialogProvider';
import { useCategoryMap } from '@/features/categories/hooks/useCategories';
import { usePaymentMethodMap } from '@/features/paymentMethods/hooks/usePaymentMethods';
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter';
import { useSettings } from '@/hooks/useSettings';
import { useDashboardStats } from '../hooks/useDashboardStats';
import { formatDisplayDate } from '@/utils/date';
import { cumulate, runningDailyAverage } from '@/utils/timeBuckets';
import { isIncludedInAnalysis } from '@/models/expense';
import { DEFAULT_SETTINGS } from '@/models/settings';
import { ROUTES } from '@/constants/routes';
import type { Totals } from '@/repositories';

interface SpendStatCardProps {
  label: string;
  icon: ReactNode;
  totals: Totals;
  color: string;
  formatValue: (n: number) => string;
}

function SpendStatCard({ label, icon, totals, color, formatValue }: SpendStatCardProps) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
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
              {formatValue(totals.total)}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap>
              {totals.count} {totals.count === 1 ? 'expense' : 'expenses'}
            </Typography>
            {totals.oneTimeTotal > 0 ? (
              <Typography variant="caption" color="warning.main" noWrap sx={{ display: 'block' }}>
                incl. {formatValue(totals.oneTimeTotal)} one-time
              </Typography>
            ) : null}
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}

interface MetricCardProps {
  label: string;
  icon: ReactNode;
  color: string;
  onClick?: () => void;
  children: ReactNode;
}

function MetricCard({ label, icon, color, onClick, children }: MetricCardProps) {
  const body = (
    <CardContent sx={{ height: '100%' }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
        <Box sx={{ display: 'inline-flex', color }}>{icon}</Box>
        <Typography variant="overline" color="text.secondary" noWrap>
          {label}
        </Typography>
      </Stack>
      {children}
    </CardContent>
  );

  return (
    <Card sx={{ height: '100%' }}>
      {onClick ? (
        <CardActionArea onClick={onClick} sx={{ height: '100%' }}>
          {body}
        </CardActionArea>
      ) : (
        body
      )}
    </Card>
  );
}

export function DashboardPage() {
  const { openAdd, openView } = useExpenseDialog();
  const categoryMap = useCategoryMap();
  const paymentMethodMap = usePaymentMethodMap();
  const formatValue = useCurrencyFormatter();
  const { data: settings } = useSettings();
  const dateFormat = settings?.dateFormat ?? DEFAULT_SETTINGS.dateFormat;

  const { data: stats, isLoading, isError, error, refetch } = useDashboardStats();

  const topCategoryBars = useMemo<BarDatum[]>(() => {
    if (!stats) return [];
    return stats.topCategories.map((entry) => {
      const category = categoryMap.get(entry.categoryId);
      return {
        label: category?.name ?? 'Unknown',
        value: entry.total,
        color: category?.color,
      };
    });
  }, [stats, categoryMap]);

  const trendSeries = useMemo<TimeSeriesDatum[]>(() => {
    if (!stats) return [];
    const averages = runningDailyAverage(stats.last30DaysDaily);
    return stats.last30DaysDaily.map((bucket, index) => ({
      label: formatDisplayDate(bucket.key, 'MMM d'),
      value: bucket.total,
      secondaryValue: averages[index]?.total,
    }));
  }, [stats]);

  const cumulativeSeries = useMemo<TimeSeriesDatum[]>(() => {
    if (!stats) return [];
    return cumulate(stats.last30DaysDaily).map((bucket) => ({
      label: formatDisplayDate(bucket.key, 'MMM d'),
      value: bucket.total,
    }));
  }, [stats]);

  const quickAddButton = (
    <Button variant="contained" size="large" startIcon={<AddIcon />} onClick={openAdd}>
      Quick Add Expense
    </Button>
  );

  if (isLoading) {
    return (
      <PageContainer
        title="Dashboard"
        subtitle="Your spending at a glance"
        actions={quickAddButton}
      >
        <LoadingState label="Loading your dashboard…" />
      </PageContainer>
    );
  }

  if (isError || !stats) {
    return (
      <PageContainer
        title="Dashboard"
        subtitle="Your spending at a glance"
        actions={quickAddButton}
      >
        <ErrorState
          message={error instanceof Error ? error.message : undefined}
          onRetry={() => void refetch()}
        />
      </PageContainer>
    );
  }

  if (stats.recent.length === 0) {
    return (
      <PageContainer title="Dashboard" subtitle="Your spending at a glance">
        <EmptyState
          icon={<ReceiptLongIcon sx={{ fontSize: 40 }} />}
          title="No expenses yet"
          description="Add your first expense to start seeing spending totals, trends and category breakdowns here."
          action={
            <Button variant="contained" size="large" startIcon={<AddIcon />} onClick={openAdd}>
              Add your first expense
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const largestExpense = stats.largestExpense;
  const mostCategory = stats.mostExpensiveCategory
    ? categoryMap.get(stats.mostExpensiveCategory.categoryId)
    : undefined;
  const mostPayment = stats.mostUsedPaymentMethod
    ? paymentMethodMap.get(stats.mostUsedPaymentMethod.paymentMethodId)
    : undefined;

  return (
    <PageContainer
      title="Dashboard"
      subtitle="Your spending at a glance"
      actions={quickAddButton}
    >
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <SpendStatCard
            label="Today"
            icon={<TodayIcon />}
            totals={stats.today}
            color="#6366F1"
            formatValue={formatValue}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <SpendStatCard
            label="This Week"
            icon={<DateRangeIcon />}
            totals={stats.week}
            color="#0EA5E9"
            formatValue={formatValue}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <SpendStatCard
            label="This Month"
            icon={<CalendarMonthIcon />}
            totals={stats.month}
            color="#16A34A"
            formatValue={formatValue}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <SpendStatCard
            label="This Year"
            icon={<EventIcon />}
            totals={stats.year}
            color="#F59E0B"
            formatValue={formatValue}
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <MetricCard label="Avg / day (month)" icon={<ShowChartIcon />} color="#6366F1">
            <Typography variant="h5" sx={{ lineHeight: 1.2 }} noWrap>
              {formatValue(stats.averageDailyThisMonth)}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Based on days elapsed this month
            </Typography>
          </MetricCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <MetricCard
            label="Largest expense"
            icon={<TrendingUpIcon />}
            color="#DC2626"
            onClick={largestExpense ? () => openView(largestExpense) : undefined}
          >
            {largestExpense ? (
              <>
                <Typography variant="h6" sx={{ lineHeight: 1.2 }} noWrap>
                  {formatValue(largestExpense.amount)}
                </Typography>
                <Typography variant="body2" color="text.secondary" noWrap>
                  {largestExpense.item}
                </Typography>
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No expenses yet
              </Typography>
            )}
          </MetricCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <MetricCard label="Top category (month)" icon={<CategoryIcon />} color="#16A34A">
            {stats.mostExpensiveCategory ? (
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
                <AppIcon
                  iconKey={mostCategory?.icon ?? 'category'}
                  size={22}
                  color={mostCategory?.color}
                />
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="subtitle1" sx={{ lineHeight: 1.2 }} noWrap>
                    {mostCategory?.name ?? 'Unknown'}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" noWrap>
                    {formatValue(stats.mostExpensiveCategory.total)}
                  </Typography>
                </Box>
              </Stack>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No spend this month
              </Typography>
            )}
          </MetricCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <MetricCard label="Top payment (month)" icon={<PaymentIcon />} color="#0EA5E9">
            {stats.mostUsedPaymentMethod ? (
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
                <AppIcon
                  iconKey={mostPayment?.icon ?? 'wallet'}
                  size={22}
                  color={mostPayment?.color}
                />
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="subtitle1" sx={{ lineHeight: 1.2 }} noWrap>
                    {mostPayment?.name ?? 'Unknown'}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" noWrap>
                    {stats.mostUsedPaymentMethod.count}{' '}
                    {stats.mostUsedPaymentMethod.count === 1 ? 'use' : 'uses'}
                  </Typography>
                </Box>
              </Stack>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No spend this month
              </Typography>
            )}
          </MetricCard>
        </Grid>

        <Grid size={{ xs: 12, md: 5 }}>
          <ChartCard
            title="Top categories"
            subtitle="This month"
            isEmpty={topCategoryBars.length === 0}
            emptyMessage="No spending recorded this month"
          >
            <BreakdownBarChart data={topCategoryBars} formatValue={formatValue} layout="vertical" />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 7 }}>
          <ChartCard
            title="Expense trend"
            subtitle="Daily spend with running daily average · Last 30 days"
            isEmpty={trendSeries.length === 0}
          >
            <TimeSeriesChart
              data={trendSeries}
              formatValue={formatValue}
              variant="area"
              seriesName="Daily spend"
              secondarySeriesName="Daily average"
            />
          </ChartCard>
        </Grid>

        <Grid size={{ xs: 12 }}>
          <ChartCard
            title="Cumulative spend"
            subtitle="Running total over the last 30 days"
            isEmpty={cumulativeSeries.length === 0}
            emptyMessage="No spending recorded in the last 30 days"
          >
            <TimeSeriesChart
              data={cumulativeSeries}
              formatValue={formatValue}
              variant="area"
              seriesName="Cumulative"
            />
          </ChartCard>
        </Grid>

        <Grid size={{ xs: 12 }}>
          <Card>
            <CardContent>
              <Stack
                direction="row"
                sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}
              >
                <Typography variant="h6">Recent expenses</Typography>
                <Link component={RouterLink} to={ROUTES.expenses} variant="body2">
                  View all
                </Link>
              </Stack>
              <List disablePadding>
                {stats.recent.map((expense, index) => {
                  const category = categoryMap.get(expense.categoryId);
                  return (
                    <Box key={expense.id}>
                      {index > 0 ? <Divider component="li" /> : null}
                      <ListItemButton
                        onClick={() => openView(expense)}
                        sx={{ borderRadius: 2, px: 1.5, py: 1.25 }}
                      >
                        <Stack
                          direction="row"
                          spacing={2}
                          sx={{ alignItems: 'center', width: '100%', minWidth: 0 }}
                        >
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{ width: 96, flexShrink: 0 }}
                            noWrap
                          >
                            {formatDisplayDate(expense.date, dateFormat)}
                          </Typography>
                          <Typography
                            variant="body2"
                            sx={{ fontWeight: 500, flex: 1, minWidth: 0 }}
                            noWrap
                          >
                            {expense.item}
                          </Typography>
                          {isIncludedInAnalysis(expense) ? null : (
                            <Chip size="small" variant="outlined" color="warning" label="Skipped" />
                          )}
                          {expense.isOneTime ? (
                            <Chip size="small" variant="outlined" color="info" label="One-time" />
                          ) : null}
                          {category ? (
                            <Chip
                              size="small"
                              variant="outlined"
                              icon={
                                <Box component="span" sx={{ display: 'inline-flex' }}>
                                  <AppIcon iconKey={category.icon} size={14} color={category.color} />
                                </Box>
                              }
                              label={category.name}
                              sx={{
                                flexShrink: 0,
                                display: { xs: 'none', sm: 'inline-flex' },
                                borderColor: `${category.color}66`,
                              }}
                            />
                          ) : null}
                          <Typography
                            variant="body2"
                            sx={{ fontWeight: 600, flexShrink: 0, whiteSpace: 'nowrap' }}
                          >
                            {formatValue(expense.amount)}
                          </Typography>
                        </Stack>
                      </ListItemButton>
                    </Box>
                  );
                })}
              </List>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </PageContainer>
  );
}

export default DashboardPage;
