import { useCallback, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import VisibilityIcon from '@mui/icons-material/VisibilityOutlined';
import EditIcon from '@mui/icons-material/EditOutlined';
import ContentCopyIcon from '@mui/icons-material/ContentCopyOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import DoNotDisturbAltIcon from '@mui/icons-material/DoNotDisturbAltOutlined';
import AnalyticsIcon from '@mui/icons-material/AnalyticsOutlined';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { PageContainer } from '@/components/layout/PageContainer';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { AppIcon } from '@/components/common/AppIcon';
import { useSnackbar } from '@/app/providers/SnackbarProvider';
import { useExpenseDialog } from '../context/ExpenseDialogProvider';
import { useExpenses, useDeleteExpense, useUpdateExpense } from '../hooks/useExpenses';
import {
  buildExpenseQuery,
  countActiveFilters,
  hasActiveFilters,
  PAGE_SIZE_OPTIONS,
  useExpenseListState,
} from '../hooks/useExpenseListState';
import { ExpenseFilterBar } from '../components/ExpenseFilterBar';
import { useCategoryMap } from '@/features/categories/hooks/useCategories';
import { usePaymentMethodMap } from '@/features/paymentMethods/hooks/usePaymentMethods';
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter';
import { useSettings } from '@/hooks/useSettings';
import { formatDisplayDate } from '@/utils/date';
import { DEFAULT_SETTINGS } from '@/models/settings';
import { isIncludedInAnalysis } from '@/models/expense';
import type { Expense } from '@/models/expense';

const RIGHT_ALIGNED = new Set(['amount', 'qty', 'actions']);
const alignFor = (columnId: string): 'left' | 'right' =>
  RIGHT_ALIGNED.has(columnId) ? 'right' : 'left';

const columnHelper = createColumnHelper<Expense>();

export function ExpensesPage() {
  const { openAdd, openEdit, openDuplicate, openView } = useExpenseDialog();
  const { notify } = useSnackbar();
  const deleteExpense = useDeleteExpense();
  const updateExpense = useUpdateExpense();

  const categoryMap = useCategoryMap();
  const paymentMethodMap = usePaymentMethodMap();
  const formatAmount = useCurrencyFormatter();
  const { data: settings } = useSettings();
  const dateFormat = settings?.dateFormat ?? DEFAULT_SETTINGS.dateFormat;

  const {
    state,
    setSearch,
    setDatePreset,
    setCustomRange,
    setCategories,
    setPaymentMethods,
    setPriceRange,
    setAnalysis,
    setSort,
    setPage,
    setPageSize,
    clearAll,
  } = useExpenseListState();

  const [confirmTarget, setConfirmTarget] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState(false);

  const toggleAnalysis = useCallback(
    async (expense: Expense) => {
      const skip = isIncludedInAnalysis(expense);
      try {
        await updateExpense.mutateAsync({
          id: expense.id,
          patch: { excludeFromAnalysis: skip },
        });
        notify({
          message: skip ? 'Skipped in analysis' : 'Included in analysis',
          severity: 'success',
        });
      } catch (err) {
        notify({
          message: err instanceof Error ? err.message : 'Could not update expense',
          severity: 'error',
        });
      }
    },
    [updateExpense, notify],
  );

  const query = useMemo(() => buildExpenseQuery(state), [state]);
  const { data, isLoading, isError, error, refetch, isFetching } = useExpenses(query);

  const items = useMemo(() => data?.items ?? [], [data]);
  const total = data?.total ?? 0;
  const filtersActive = hasActiveFilters(state.filters);
  const activeFilterCount = countActiveFilters(state.filters);

  const columns = useMemo(
    () => [
      columnHelper.accessor('date', {
        id: 'date',
        header: 'Date',
        cell: (info) => formatDisplayDate(info.getValue(), dateFormat),
      }),
      columnHelper.accessor('item', {
        id: 'item',
        header: 'Item',
        cell: (info) => (
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
            <Typography variant="body2" sx={{ fontWeight: 500 }}>
              {info.getValue()}
            </Typography>
            {isIncludedInAnalysis(info.row.original) ? null : (
              <Tooltip title="Left out of Analytics, Dashboard and Item Grid">
                <Chip size="small" label="Skipped" variant="outlined" color="warning" />
              </Tooltip>
            )}
            {info.row.original.isOneTime ? (
              <Tooltip title="One-time expense — called out separately from regular spending">
                <Chip size="small" label="One-time" variant="outlined" color="info" />
              </Tooltip>
            ) : null}
          </Stack>
        ),
      }),
      columnHelper.accessor('store', {
        id: 'store',
        header: 'Store',
        cell: (info) => (
          <Typography variant="body2" color="text.secondary">
            {info.getValue() ?? '—'}
          </Typography>
        ),
      }),
      columnHelper.accessor('categoryId', {
        id: 'category',
        header: 'Category',
        cell: (info) => {
          const category = categoryMap.get(info.getValue());
          if (!category) {
            return <Chip size="small" label="Unknown" variant="outlined" />;
          }
          return (
            <Chip
              size="small"
              variant="outlined"
              icon={
                <Box component="span" sx={{ display: 'inline-flex' }}>
                  <AppIcon iconKey={category.icon} size={16} color={category.color} />
                </Box>
              }
              label={category.name}
              sx={{ borderColor: `${category.color}66` }}
            />
          );
        },
      }),
      columnHelper.accessor('amount', {
        id: 'amount',
        header: 'Amount',
        cell: (info) => (
          <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
            {formatAmount(info.getValue())}
          </Typography>
        ),
      }),
      columnHelper.accessor('qty', {
        id: 'qty',
        header: 'Qty',
        cell: (info) => {
          const qty = info.getValue();
          if (qty === undefined) {
            return (
              <Typography variant="body2" color="text.secondary">
                —
              </Typography>
            );
          }
          const unit = info.row.original.unit;
          return (
            <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
              {unit ? `${qty} ${unit}` : qty}
            </Typography>
          );
        },
      }),
      columnHelper.accessor('paymentMethodId', {
        id: 'paymentMethod',
        header: 'Payment Method',
        cell: (info) => {
          const method = paymentMethodMap.get(info.getValue());
          if (!method) {
            return (
              <Typography variant="body2" color="text.secondary">
                Unknown
              </Typography>
            );
          }
          return (
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <AppIcon iconKey={method.icon} size={18} color={method.color} />
              <Typography variant="body2">{method.name}</Typography>
            </Stack>
          );
        },
      }),
      columnHelper.display({
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => {
          const expense = row.original;
          const included = isIncludedInAnalysis(expense);
          return (
            <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end' }}>
              <Tooltip title={included ? 'Skip in analysis' : 'Include in analysis'}>
                <IconButton
                  size="small"
                  aria-label={included ? 'Skip expense in analysis' : 'Include expense in analysis'}
                  onClick={() => void toggleAnalysis(expense)}
                >
                  {included ? (
                    <DoNotDisturbAltIcon fontSize="small" />
                  ) : (
                    <AnalyticsIcon fontSize="small" color="warning" />
                  )}
                </IconButton>
              </Tooltip>
              <Tooltip title="View">
                <IconButton size="small" aria-label="View expense" onClick={() => openView(expense)}>
                  <VisibilityIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Edit">
                <IconButton size="small" aria-label="Edit expense" onClick={() => openEdit(expense)}>
                  <EditIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Duplicate">
                <IconButton
                  size="small"
                  aria-label="Duplicate expense"
                  onClick={() => openDuplicate(expense)}
                >
                  <ContentCopyIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Delete">
                <IconButton
                  size="small"
                  color="error"
                  aria-label="Delete expense"
                  onClick={() => setConfirmTarget(expense)}
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Stack>
          );
        },
      }),
    ],
    [
      categoryMap,
      paymentMethodMap,
      formatAmount,
      dateFormat,
      openView,
      openEdit,
      openDuplicate,
      toggleAnalysis,
    ],
  );

  const table = useReactTable({
    data: items,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const handleConfirmDelete = async () => {
    if (!confirmTarget) return;
    setDeleting(true);
    try {
      await deleteExpense.mutateAsync(confirmTarget.id);
      notify({ message: 'Expense deleted', severity: 'success' });
      if (items.length === 1 && state.page > 0) {
        setPage(state.page - 1);
      }
    } catch (err) {
      notify({
        message: err instanceof Error ? err.message : 'Could not delete expense',
        severity: 'error',
      });
    } finally {
      setDeleting(false);
      setConfirmTarget(null);
    }
  };

  const addButton = (
    <Button variant="contained" startIcon={<AddIcon />} onClick={openAdd}>
      Add Expense
    </Button>
  );

  const clearAllButton = (
    <Button variant="outlined" onClick={clearAll}>
      Clear all filters
    </Button>
  );

  return (
    <PageContainer
      title="Expenses"
      subtitle="Record and review what you spend"
      actions={addButton}
    >
      {isLoading ? (
        <LoadingState label="Loading expenses…" />
      ) : isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : undefined}
          onRetry={() => void refetch()}
        />
      ) : (
        <>
          <ExpenseFilterBar
            filters={state.filters}
            sort={state.sort}
            activeFilterCount={activeFilterCount}
            onSearchChange={setSearch}
            onDatePresetChange={setDatePreset}
            onCustomRangeChange={setCustomRange}
            onCategoriesChange={setCategories}
            onPaymentMethodsChange={setPaymentMethods}
            onPriceRangeChange={setPriceRange}
            onAnalysisChange={setAnalysis}
            onSortChange={setSort}
            onClearAll={clearAll}
          />

          {total === 0 ? (
            <EmptyState
              icon={<ReceiptLongIcon sx={{ fontSize: 40 }} />}
              title={filtersActive ? 'No results match your filters' : 'No expenses yet — add your first'}
              description={
                filtersActive
                  ? 'Try adjusting or clearing your filters to see more expenses.'
                  : 'Start tracking your spending by recording your first expense.'
              }
              action={filtersActive ? clearAllButton : addButton}
            />
          ) : (
            <Paper variant="outlined">
              <Box sx={{ height: 4 }}>{isFetching ? <LinearProgress /> : null}</Box>
              <TableContainer>
                <Table>
                  <TableHead>
                    {table.getHeaderGroups().map((headerGroup) => (
                      <TableRow key={headerGroup.id}>
                        {headerGroup.headers.map((header) => (
                          <TableCell key={header.id} align={alignFor(header.column.id)}>
                            {header.isPlaceholder
                              ? null
                              : flexRender(header.column.columnDef.header, header.getContext())}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableHead>
                  <TableBody>
                    {table.getRowModel().rows.map((row) => (
                      <TableRow key={row.id} hover>
                        {row.getVisibleCells().map((cell) => (
                          <TableCell key={cell.id} align={alignFor(cell.column.id)}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
              <TablePagination
                component="div"
                count={total}
                page={state.page}
                onPageChange={(_event, newPage) => setPage(newPage)}
                rowsPerPage={state.pageSize}
                rowsPerPageOptions={[...PAGE_SIZE_OPTIONS]}
                onRowsPerPageChange={(event) => setPageSize(parseInt(event.target.value, 10))}
              />
            </Paper>
          )}
        </>
      )}

      <ConfirmDialog
        open={confirmTarget !== null}
        title="Delete expense"
        message={confirmTarget ? `Delete "${confirmTarget.item}"? This can't be undone.` : ''}
        confirmLabel={deleting ? 'Deleting…' : 'Delete'}
        destructive
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          if (!deleting) setConfirmTarget(null);
        }}
      />
    </PageContainer>
  );
}

export default ExpensesPage;
