import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Box,
  Button,
  Link,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableFooter,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import { PageContainer } from '@/components/layout/PageContainer';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useSnackbar } from '@/app/providers/SnackbarProvider';
import { useExpensesInRange } from '@/features/expenses/hooks/useExpenses';
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter';
import { useSettings } from '@/hooks/useSettings';
import { DEFAULT_SETTINGS } from '@/models/settings';
import { isIncludedInAnalysis } from '@/models/expense';
import { formatDisplayDate } from '@/utils/date';
import { downloadTextFile } from '@/services/exportService';
import { DrilldownDialog } from '@/features/drilldown/components/DrilldownDialog';
import type { DrilldownSelection } from '@/features/drilldown/selection';
import { GridFilterBar } from '../components/GridFilterBar';
import { buildExpenseGrid } from '../buildExpenseGrid';
import { buildGridCsv } from '../exportGridCsv';
import { createDefaultGridFilter, resolveGridRange } from '../gridFilterState';
import type { GridFilterState } from '../gridFilterState';

// Sticky left column keeps the item name in view while scrolling horizontally.
// Backgrounds must be opaque so scrolled cells don't bleed through.
const stickyLeft = (zIndex: number) =>
  ({ position: 'sticky', left: 0, bgcolor: 'background.paper', zIndex }) as const;

const NUMERIC = { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } as const;
const GROUP_DIVIDER = { borderLeft: '1px solid', borderColor: 'divider' } as const;

interface SummaryStatProps {
  label: string;
  value: string;
}

function SummaryStat({ label, value }: SummaryStatProps) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="overline" color="text.secondary" noWrap>
        {label}
      </Typography>
      <Typography variant="h5" sx={{ lineHeight: 1.15 }} noWrap>
        {value}
      </Typography>
    </Box>
  );
}

export function ExpenseGridPage() {
  const [filterState, setFilterState] = useState<GridFilterState>(createDefaultGridFilter);
  const [selection, setSelection] = useState<DrilldownSelection | null>(null);
  const { notify } = useSnackbar();
  const formatAmount = useCurrencyFormatter();
  const { data: settings } = useSettings();
  const decimals = settings?.decimalPrecision ?? DEFAULT_SETTINGS.decimalPrecision;
  const dateFormat = settings?.dateFormat ?? DEFAULT_SETTINGS.dateFormat;

  const range = useMemo(() => resolveGridRange(filterState), [filterState]);
  const { data, isLoading, isError, error, refetch } = useExpensesInRange(range.from, range.to);
  const drilldownFilter = useMemo(() => ({ from: range.from, to: range.to }), [range]);

  // The pivot is an aggregate view, so expenses marked as skipped stay out of it.
  const grid = useMemo(
    () => buildExpenseGrid((data ?? []).filter(isIncludedInAnalysis), decimals),
    [data, decimals],
  );

  const formatColumnDate = (iso: string): string => formatDisplayDate(iso, dateFormat);

  const handleExport = () => {
    try {
      const csv = buildGridCsv(grid, formatColumnDate);
      downloadTextFile(`expense-grid-${range.from}_${range.to}.csv`, 'text/csv;charset=utf-8', csv);
    } catch {
      notify({ message: 'Could not export the grid', severity: 'error' });
    }
  };

  const exportButton = (
    <Button
      variant="contained"
      startIcon={<DownloadIcon />}
      onClick={handleExport}
      disabled={grid.rows.length === 0}
    >
      Export CSV
    </Button>
  );

  let content: ReactNode;
  if (isError) {
    content = (
      <ErrorState
        message={error instanceof Error ? error.message : undefined}
        onRetry={() => void refetch()}
      />
    );
  } else if (isLoading) {
    content = <LoadingState label="Building the grid…" />;
  } else if (grid.rows.length === 0) {
    content = (
      <EmptyState
        icon={<ReceiptLongIcon sx={{ fontSize: 40 }} />}
        title="No expenses in this period"
        description="Use the arrows to browse other periods, or add expenses to see the grid."
      />
    );
  } else {
    content = (
      <>
        <Paper variant="outlined" sx={{ p: 2.5, mb: 3 }}>
          <Stack direction="row" spacing={{ xs: 4, sm: 6 }} sx={{ flexWrap: 'wrap', rowGap: 2 }}>
            <SummaryStat label="Total spend" value={formatAmount(grid.grandTotal)} />
            <SummaryStat label="Items" value={String(grid.rows.length)} />
            <SummaryStat label="Days" value={String(grid.dates.length)} />
          </Stack>
        </Paper>

        <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
          <TableContainer sx={{ maxHeight: '70vh' }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell rowSpan={2} sx={{ ...stickyLeft(3), fontWeight: 700 }}>
                    Item
                  </TableCell>
                  {grid.dates.map((date) => (
                    <TableCell
                      key={date}
                      colSpan={2}
                      align="center"
                      sx={{ ...GROUP_DIVIDER, py: 1 }}
                    >
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ display: 'block', lineHeight: 1.1, textTransform: 'uppercase' }}
                      >
                        {formatDisplayDate(date, 'EEE')}
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.25 }}>
                        {formatDisplayDate(date, 'MMM d')}
                      </Typography>
                    </TableCell>
                  ))}
                  <TableCell
                    rowSpan={2}
                    align="right"
                    sx={{ ...GROUP_DIVIDER, fontWeight: 700, color: 'primary.main' }}
                  >
                    Total
                  </TableCell>
                </TableRow>
                <TableRow>
                  {grid.dates.map((date) => [
                    <TableCell
                      key={`${date}-qty`}
                      align="right"
                      sx={{ ...GROUP_DIVIDER, color: 'text.secondary', fontWeight: 600 }}
                    >
                      Qty
                    </TableCell>,
                    <TableCell
                      key={`${date}-price`}
                      align="right"
                      sx={{ color: 'text.secondary', fontWeight: 600 }}
                    >
                      Price
                    </TableCell>,
                  ])}
                </TableRow>
              </TableHead>
              <TableBody>
                {grid.rows.map((row) => (
                  <TableRow
                    key={row.item}
                    hover
                    sx={{ cursor: 'pointer' }}
                    onClick={() => setSelection({ kind: 'item', label: row.item, item: row.item })}
                  >
                    <TableCell sx={{ ...stickyLeft(1), fontWeight: 500 }}>
                      <Link
                        component="button"
                        type="button"
                        underline="hover"
                        color="inherit"
                        onClick={() =>
                          setSelection({ kind: 'item', label: row.item, item: row.item })
                        }
                        sx={{ font: 'inherit', fontWeight: 500, textAlign: 'left' }}
                      >
                        {row.item}
                      </Link>
                    </TableCell>
                    {grid.dates.map((date) => {
                      const cell = row.cells[date];
                      const qtyText =
                        cell && cell.qty !== undefined
                          ? `${cell.qty}${cell.unit ? ` ${cell.unit}` : ''}`
                          : '';
                      return [
                        <TableCell
                          key={`${date}-qty`}
                          align="right"
                          sx={{ ...GROUP_DIVIDER, ...NUMERIC, color: 'text.secondary' }}
                        >
                          {qtyText}
                        </TableCell>,
                        <TableCell key={`${date}-price`} align="right" sx={NUMERIC}>
                          {cell ? formatAmount(cell.amount) : ''}
                        </TableCell>,
                      ];
                    })}
                    <TableCell
                      align="right"
                      sx={{
                        ...GROUP_DIVIDER,
                        ...NUMERIC,
                        fontWeight: 700,
                        color: 'primary.main',
                        bgcolor: 'action.hover',
                      }}
                    >
                      {formatAmount(row.total)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow sx={{ '& td': { borderTop: '2px solid', borderColor: 'divider' } }}>
                  <TableCell sx={{ ...stickyLeft(1), fontWeight: 700, color: 'text.primary' }}>
                    Daily Total
                  </TableCell>
                  {grid.dates.map((date) => (
                    <TableCell
                      key={date}
                      colSpan={2}
                      align="right"
                      sx={{ ...GROUP_DIVIDER, ...NUMERIC, fontWeight: 700, color: 'text.primary' }}
                    >
                      {formatAmount(grid.dailyTotals[date] ?? 0)}
                    </TableCell>
                  ))}
                  <TableCell
                    align="right"
                    sx={{
                      ...GROUP_DIVIDER,
                      ...NUMERIC,
                      fontWeight: 800,
                      color: 'primary.main',
                      bgcolor: 'action.hover',
                    }}
                  >
                    {formatAmount(grid.grandTotal)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </TableContainer>
        </Paper>
      </>
    );
  }

  return (
    <PageContainer
      title="Item Grid"
      subtitle="Items by date, with per-item and daily totals · click an item for details"
      actions={exportButton}
    >
      <GridFilterBar value={filterState} onChange={setFilterState} />
      {content}
      <DrilldownDialog
        open={selection !== null}
        filter={drilldownFilter}
        range={range}
        selection={selection}
        onClose={() => setSelection(null)}
      />
    </PageContainer>
  );
}

export default ExpenseGridPage;
