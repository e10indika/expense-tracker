import { useMemo, useState } from 'react';
import {
  Button,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableFooter,
  TableHead,
  TableRow,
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
import { formatDisplayDate } from '@/utils/date';
import { downloadTextFile } from '@/services/exportService';
import { GridFilterBar } from '../components/GridFilterBar';
import { buildExpenseGrid } from '../buildExpenseGrid';
import { buildGridCsv } from '../exportGridCsv';
import { createDefaultGridFilter, resolveGridRange } from '../gridFilterState';
import type { GridFilterState } from '../gridFilterState';

const STICKY_FIRST_COLUMN = {
  position: 'sticky',
  left: 0,
  bgcolor: 'background.paper',
  zIndex: 1,
} as const;

export function ExpenseGridPage() {
  const [filterState, setFilterState] = useState<GridFilterState>(createDefaultGridFilter);
  const { notify } = useSnackbar();
  const formatAmount = useCurrencyFormatter();
  const { data: settings } = useSettings();
  const decimals = settings?.decimalPrecision ?? DEFAULT_SETTINGS.decimalPrecision;
  const dateFormat = settings?.dateFormat ?? DEFAULT_SETTINGS.dateFormat;

  const range = useMemo(() => resolveGridRange(filterState), [filterState]);
  const { data, isLoading, isError, error, refetch } = useExpensesInRange(range.from, range.to);

  const grid = useMemo(() => buildExpenseGrid(data ?? [], decimals), [data, decimals]);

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

  return (
    <PageContainer
      title="Item Grid"
      subtitle="Items by date, with per-item and daily totals"
      actions={exportButton}
    >
      <GridFilterBar value={filterState} onChange={setFilterState} />

      {isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : undefined}
          onRetry={() => void refetch()}
        />
      ) : isLoading ? (
        <LoadingState label="Building the grid…" />
      ) : grid.rows.length === 0 ? (
        <EmptyState
          icon={<ReceiptLongIcon sx={{ fontSize: 40 }} />}
          title="No expenses in this period"
          description="Pick a different period or add expenses to see the grid."
        />
      ) : (
        <Paper variant="outlined">
          <TableContainer sx={{ maxHeight: '70vh' }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell rowSpan={2} sx={{ ...STICKY_FIRST_COLUMN, fontWeight: 700 }}>
                    Item
                  </TableCell>
                  {grid.dates.map((date) => (
                    <TableCell key={date} colSpan={2} align="center" sx={{ fontWeight: 700 }}>
                      {formatColumnDate(date)}
                    </TableCell>
                  ))}
                  <TableCell rowSpan={2} align="right" sx={{ fontWeight: 700 }}>
                    Total
                  </TableCell>
                </TableRow>
                <TableRow>
                  {grid.dates.map((date) => [
                    <TableCell key={`${date}-qty`} align="right">
                      Qty
                    </TableCell>,
                    <TableCell key={`${date}-price`} align="right">
                      Price
                    </TableCell>,
                  ])}
                </TableRow>
              </TableHead>
              <TableBody>
                {grid.rows.map((row) => (
                  <TableRow key={row.item} hover>
                    <TableCell sx={{ ...STICKY_FIRST_COLUMN, fontWeight: 500 }}>
                      {row.item}
                    </TableCell>
                    {grid.dates.map((date) => {
                      const cell = row.cells[date];
                      return [
                        <TableCell key={`${date}-qty`} align="right">
                          {cell && cell.qty !== undefined
                            ? `${cell.qty}${cell.unit ? ` ${cell.unit}` : ''}`
                            : ''}
                        </TableCell>,
                        <TableCell key={`${date}-price`} align="right">
                          {cell ? formatAmount(cell.amount) : ''}
                        </TableCell>,
                      ];
                    })}
                    <TableCell align="right" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                      {formatAmount(row.total)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell sx={{ ...STICKY_FIRST_COLUMN, fontWeight: 700 }}>Daily Total</TableCell>
                  {grid.dates.map((date) => (
                    <TableCell
                      key={date}
                      colSpan={2}
                      align="right"
                      sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}
                    >
                      {formatAmount(grid.dailyTotals[date] ?? 0)}
                    </TableCell>
                  ))}
                  <TableCell align="right" sx={{ fontWeight: 800, whiteSpace: 'nowrap' }}>
                    {formatAmount(grid.grandTotal)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </PageContainer>
  );
}

export default ExpenseGridPage;
