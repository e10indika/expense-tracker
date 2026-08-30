import { useEffect, useMemo, useRef, useState } from 'react';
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
  useTheme,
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

// Sticky left columns keep the item name and its total in view while scrolling
// horizontally through the date columns. Backgrounds must be opaque so scrolled
// cells don't bleed through, and each column's `left` must match the combined
// fixed width of the columns already pinned before it.
const ITEM_COL_WIDTH = 200;

const stickyColumn = (left: number, zIndex: number) =>
  ({ position: 'sticky', left, bgcolor: 'background.paper', zIndex }) as const;

const NUMERIC = { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } as const;
const GROUP_DIVIDER = { borderLeft: '1px solid', borderColor: 'divider' } as const;
const ELLIPSIS = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const;

// Solid (opaque) tints for the big-value row highlight, chosen per theme mode
// so existing text colors (text.primary/secondary, primary.main) stay readable
// on top — an alpha-blended color would let scrolled content bleed through the
// sticky Item/Total columns, and MUI's own `warning.light` is a bright yellow
// that washes out light text in dark mode.
const BIG_VALUE_BG_LIGHT = '#FEF3C7';
const BIG_VALUE_BG_DARK = '#3D2E14';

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
  const theme = useTheme();
  const bigValueBg = theme.palette.mode === 'dark' ? BIG_VALUE_BG_DARK : BIG_VALUE_BG_LIGHT;
  const formatAmount = useCurrencyFormatter();
  const { data: settings } = useSettings();
  const decimals = settings?.decimalPrecision ?? DEFAULT_SETTINGS.decimalPrecision;
  const dateFormat = settings?.dateFormat ?? DEFAULT_SETTINGS.dateFormat;
  const includeSkipped = settings?.includeExcludedInAnalysis === true;

  const range = useMemo(() => resolveGridRange(filterState), [filterState]);
  const { data, isLoading, isError, error, refetch } = useExpensesInRange(range.from, range.to);
  const drilldownFilter = useMemo(
    () => ({ from: range.from, to: range.to, includeSkipped }),
    [range, includeSkipped],
  );

  // The pivot is an aggregate view, so expenses marked as skipped stay out of
  // it — unless the Settings → Analysis override is on.
  const grid = useMemo(
    () =>
      buildExpenseGrid(
        includeSkipped ? (data ?? []) : (data ?? []).filter(isIncludedInAnalysis),
        decimals,
      ),
    [data, decimals, includeSkipped],
  );

  // The header has two stacked rows (date labels, then Qty/Price), but MUI's
  // `stickyHeader` pins every head cell at the same `top: 0` — fine for a
  // single row, but it makes row 2 stick on top of row 1 instead of below it.
  // Measure row 1's rendered height so row 2 can offset its own sticky `top`.
  const headerRow1Ref = useRef<HTMLTableRowElement>(null);
  const [headerRow1Height, setHeaderRow1Height] = useState(0);
  useEffect(() => {
    setHeaderRow1Height(headerRow1Ref.current?.getBoundingClientRect().height ?? 0);
  }, [grid.dates]);

  // Flags rows whose total stands out from the rest of the period, so big-ticket
  // items are easy to spot at a glance. "Stands out" = more than one standard
  // deviation above the mean of the totals currently on screen.
  const bigValueThreshold = useMemo(() => {
    const totals = grid.rows.map((row) => row.total);
    if (totals.length === 0) return Infinity;
    const mean = totals.reduce((sum, value) => sum + value, 0) / totals.length;
    const variance =
      totals.reduce((sum, value) => sum + (value - mean) ** 2, 0) / totals.length;
    return mean + Math.sqrt(variance);
  }, [grid.rows]);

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
          {grid.rows.some((row) => row.total > bigValueThreshold) && (
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: 2 }}>
              <Box sx={{ width: 12, height: 12, borderRadius: 0.5, bgcolor: bigValueBg }} />
              <Typography variant="caption" color="text.secondary">
                Highlighted rows are notably above the average total for this period
              </Typography>
            </Stack>
          )}
          {grid.rows.some((row) => row.hasOneTime) && (
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: 1 }}>
              <Typography sx={{ lineHeight: 1 }}>⚡</Typography>
              <Typography variant="caption" color="text.secondary">
                Marks items that include a one-time expense in this period
              </Typography>
            </Stack>
          )}
        </Paper>

        <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
          <TableContainer sx={{ maxHeight: '70vh' }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow ref={headerRow1Ref}>
                  <TableCell
                    rowSpan={2}
                    sx={{ ...stickyColumn(0, 3), fontWeight: 700, maxWidth: ITEM_COL_WIDTH, ...ELLIPSIS }}
                  >
                    Item
                  </TableCell>
                  <TableCell
                    rowSpan={2}
                    align="right"
                    sx={{
                      ...stickyColumn(ITEM_COL_WIDTH, 3),
                      ...GROUP_DIVIDER,
                      fontWeight: 700,
                      color: 'primary.main',
                    }}
                  >
                    Total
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
                </TableRow>
                <TableRow>
                  {grid.dates.map((date) => [
                    <TableCell
                      key={`${date}-qty`}
                      align="right"
                      sx={{
                        ...GROUP_DIVIDER,
                        color: 'text.secondary',
                        fontWeight: 600,
                        top: headerRow1Height,
                      }}
                    >
                      Qty
                    </TableCell>,
                    <TableCell
                      key={`${date}-price`}
                      align="right"
                      sx={{ color: 'text.secondary', fontWeight: 600, top: headerRow1Height }}
                    >
                      Price
                    </TableCell>,
                  ])}
                </TableRow>
              </TableHead>
              <TableBody>
                {grid.rows.map((row) => {
                  const isBigValue = row.total > bigValueThreshold;
                  return (
                    <TableRow
                      key={row.item}
                      hover
                      sx={{ cursor: 'pointer', ...(isBigValue && { bgcolor: bigValueBg }) }}
                      onClick={() =>
                        setSelection({ kind: 'item', label: row.item, item: row.item })
                      }
                    >
                      <TableCell
                        sx={{
                          ...stickyColumn(0, 1),
                          ...(isBigValue && { bgcolor: bigValueBg }),
                          fontWeight: 500,
                          maxWidth: ITEM_COL_WIDTH,
                          ...ELLIPSIS,
                        }}
                      >
                        <Link
                          component="button"
                          type="button"
                          underline="hover"
                          color="inherit"
                          title={
                            row.hasOneTime ? `${row.item} — includes a one-time expense` : row.item
                          }
                          onClick={() =>
                            setSelection({ kind: 'item', label: row.item, item: row.item })
                          }
                          sx={{
                            font: 'inherit',
                            fontWeight: 500,
                            textAlign: 'left',
                            display: 'block',
                            width: '100%',
                            ...ELLIPSIS,
                          }}
                        >
                          {row.hasOneTime ? `⚡ ${row.item}` : row.item}
                        </Link>
                      </TableCell>
                      <TableCell
                        align="right"
                        sx={{
                          ...stickyColumn(ITEM_COL_WIDTH, 1),
                          ...GROUP_DIVIDER,
                          ...NUMERIC,
                          fontWeight: 700,
                          color: 'primary.main',
                          bgcolor: isBigValue ? bigValueBg : 'action.hover',
                        }}
                      >
                        {formatAmount(row.total)}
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
                    </TableRow>
                  );
                })}
              </TableBody>
              <TableFooter>
                <TableRow sx={{ '& td': { borderTop: '2px solid', borderColor: 'divider' } }}>
                  <TableCell
                    sx={{ ...stickyColumn(0, 1), fontWeight: 700, color: 'text.primary' }}
                  >
                    Daily Total
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{
                      ...stickyColumn(ITEM_COL_WIDTH, 1),
                      ...GROUP_DIVIDER,
                      ...NUMERIC,
                      fontWeight: 800,
                      color: 'primary.main',
                      bgcolor: 'action.hover',
                    }}
                  >
                    {formatAmount(grid.grandTotal)}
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
