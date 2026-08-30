import { useEffect, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { DefaultValues, SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link as RouterLink } from 'react-router-dom';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormHelperText,
  InputAdornment,
  InputLabel,
  Link,
  MenuItem,
  Select,
  Stack,
  Switch,
  TextField,
} from '@mui/material';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { AppIcon } from '@/components/common/AppIcon';
import { useSnackbar } from '@/app/providers/SnackbarProvider';
import { useSettings } from '@/hooks/useSettings';
import { useCategories } from '@/features/categories/hooks/useCategories';
import { usePaymentMethods } from '@/features/paymentMethods/hooks/usePaymentMethods';
import { useCreateExpense, useUpdateExpense, useExpenseSuggestions } from '../hooks/useExpenses';
import { expenseInputSchema } from '@/models/expense';
import type { Expense, ExpenseInput } from '@/models/expense';
import { DEFAULT_SETTINGS } from '@/models/settings';
import { findCurrency } from '@/constants/currencies';
import { QUANTITY_UNITS } from '@/constants/units';
import { fromISODate, toISODate, todayISO } from '@/utils/date';
import { ROUTES } from '@/constants/routes';

export type ExpenseFormMode = 'add' | 'edit' | 'duplicate';

interface ExpenseFormDialogProps {
  open: boolean;
  mode: ExpenseFormMode;
  initial?: Expense;
  onClose: () => void;
}

function buildDefaults(
  mode: ExpenseFormMode,
  initial: Expense | undefined,
  defaultCategoryId: string,
  defaultPaymentMethodId: string,
): DefaultValues<ExpenseInput> {
  if ((mode === 'edit' || mode === 'duplicate') && initial) {
    return {
      item: initial.item,
      amount: initial.amount,
      qty: initial.qty,
      unit: initial.unit ?? '',
      date: mode === 'duplicate' ? todayISO() : initial.date,
      categoryId: initial.categoryId,
      paymentMethodId: initial.paymentMethodId,
      store: initial.store ?? '',
      notes: initial.notes ?? '',
      excludeFromAnalysis: initial.excludeFromAnalysis === true,
      isOneTime: initial.isOneTime === true,
    };
  }
  return {
    item: '',
    amount: undefined,
    qty: undefined,
    unit: '',
    date: todayISO(),
    categoryId: defaultCategoryId,
    paymentMethodId: defaultPaymentMethodId,
    store: '',
    notes: '',
    excludeFromAnalysis: false,
    isOneTime: false,
  };
}

const TITLE: Record<ExpenseFormMode, string> = {
  add: 'Add Expense',
  edit: 'Edit Expense',
  duplicate: 'Duplicate Expense',
};

const SUBMIT_LABEL: Record<ExpenseFormMode, string> = {
  add: 'Add Expense',
  edit: 'Save Changes',
  duplicate: 'Add Copy',
};

export function ExpenseFormDialog({ open, mode, initial, onClose }: ExpenseFormDialogProps) {
  const { notify } = useSnackbar();
  const { data: settings } = useSettings();
  const { data: categoryData } = useCategories();
  const { data: paymentMethodData } = usePaymentMethods();
  const createExpense = useCreateExpense();
  const updateExpense = useUpdateExpense();
  const { data: suggestions } = useExpenseSuggestions();

  const itemOptions = suggestions?.items ?? [];
  const storeOptions = suggestions?.stores ?? [];

  const categories = categoryData ?? [];
  const paymentMethods = paymentMethodData ?? [];
  const missingSetup = categories.length === 0 || paymentMethods.length === 0;

  const currencyCode = settings?.currency ?? DEFAULT_SETTINGS.currency;
  const decimals = settings?.decimalPrecision ?? DEFAULT_SETTINGS.decimalPrecision;
  const defaultCategoryId = settings?.defaultCategoryId ?? '';
  const defaultPaymentMethodId = settings?.defaultPaymentMethodId ?? '';

  const currencySymbol = useMemo(
    () => findCurrency(currencyCode)?.symbol ?? currencyCode,
    [currencyCode],
  );

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ExpenseInput>({
    resolver: zodResolver(expenseInputSchema),
    defaultValues: buildDefaults(mode, initial, defaultCategoryId, defaultPaymentMethodId),
  });

  useEffect(() => {
    if (open) {
      reset(buildDefaults(mode, initial, defaultCategoryId, defaultPaymentMethodId));
    }
  }, [open, mode, initial, defaultCategoryId, defaultPaymentMethodId, reset]);

  const pending = createExpense.isPending || updateExpense.isPending;

  const onSubmit: SubmitHandler<ExpenseInput> = async (values) => {
    const payload: ExpenseInput = {
      item: values.item.trim(),
      amount: values.amount,
      qty: typeof values.qty === 'number' && values.qty > 0 ? values.qty : undefined,
      unit: values.unit && values.unit.trim().length > 0 ? values.unit.trim() : undefined,
      date: values.date,
      categoryId: values.categoryId,
      paymentMethodId: values.paymentMethodId,
      store: values.store && values.store.trim().length > 0 ? values.store.trim() : undefined,
      notes: values.notes && values.notes.trim().length > 0 ? values.notes.trim() : undefined,
      // Always explicit: an edit that re-includes an expense must overwrite the stored true.
      excludeFromAnalysis: values.excludeFromAnalysis === true,
      isOneTime: values.isOneTime === true,
    };
    try {
      if (mode === 'edit' && initial) {
        await updateExpense.mutateAsync({ id: initial.id, patch: payload });
        notify({ message: 'Expense updated', severity: 'success' });
      } else {
        await createExpense.mutateAsync(payload);
        notify({
          message: mode === 'duplicate' ? 'Expense duplicated' : 'Expense added',
          severity: 'success',
        });
      }
      onClose();
    } catch (error) {
      notify({
        message: error instanceof Error ? error.message : 'Could not save expense',
        severity: 'error',
      });
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{TITLE[mode]}</DialogTitle>
      {missingSetup ? (
        <>
          <DialogContent>
            <Alert severity="info">
              You need at least one category and one payment method before recording an expense.
              <Box sx={{ mt: 1.5, display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                {categories.length === 0 ? (
                  <Link component={RouterLink} to={ROUTES.categories} onClick={onClose}>
                    Add a category
                  </Link>
                ) : null}
                {paymentMethods.length === 0 ? (
                  <Link component={RouterLink} to={ROUTES.paymentMethods} onClick={onClose}>
                    Add a payment method
                  </Link>
                ) : null}
              </Box>
            </Alert>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={onClose} color="inherit">
              Close
            </Button>
          </DialogActions>
        </>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <DialogContent>
            <LocalizationProvider dateAdapter={AdapterDateFns}>
              <Stack spacing={2.5} sx={{ mt: 1 }}>
                <Controller
                  name="item"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Autocomplete
                      freeSolo
                      autoHighlight
                      handleHomeEndKeys
                      options={itemOptions}
                      value={field.value ?? ''}
                      onChange={(_event, value) => field.onChange(value ?? '')}
                      onInputChange={(_event, value) => field.onChange(value)}
                      onBlur={field.onBlur}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label="Item"
                          autoFocus
                          error={Boolean(fieldState.error)}
                          helperText={fieldState.error?.message ?? ' '}
                        />
                      )}
                    />
                  )}
                />

                <Controller
                  name="amount"
                  control={control}
                  render={({ field, fieldState }) => {
                    const display =
                      typeof field.value === 'number' && Number.isFinite(field.value)
                        ? field.value.toFixed(decimals)
                        : '';
                    return (
                      <TextField
                        label="Amount"
                        fullWidth
                        value={display}
                        onChange={(event) => {
                          const digits = event.target.value.replace(/\D/g, '');
                          field.onChange(
                            digits === '' ? undefined : parseInt(digits, 10) / 10 ** decimals,
                          );
                        }}
                        onBlur={field.onBlur}
                        error={Boolean(fieldState.error)}
                        helperText={fieldState.error?.message ?? ' '}
                        slotProps={{
                          input: {
                            startAdornment: (
                              <InputAdornment position="start">{currencySymbol}</InputAdornment>
                            ),
                          },
                          htmlInput: {
                            inputMode: 'numeric',
                            'aria-label': 'Amount',
                          },
                        }}
                      />
                    );
                  }}
                />

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <TextField
                    label="Quantity"
                    type="number"
                    fullWidth
                    error={Boolean(errors.qty)}
                    helperText={errors.qty?.message ?? 'Optional'}
                    slotProps={{
                      htmlInput: {
                        step: 'any',
                        min: 0,
                        inputMode: 'decimal',
                        'aria-label': 'Quantity',
                      },
                    }}
                    {...register('qty', {
                      setValueAs: (v) =>
                        v === '' || v === null || v === undefined ? undefined : Number(v),
                    })}
                  />
                  <Controller
                    name="unit"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Autocomplete
                        freeSolo
                        autoHighlight
                        handleHomeEndKeys
                        fullWidth
                        options={QUANTITY_UNITS}
                        value={field.value ?? ''}
                        onChange={(_event, value) => field.onChange(value ?? '')}
                        onInputChange={(_event, value) => field.onChange(value)}
                        onBlur={field.onBlur}
                        renderInput={(params) => (
                          <TextField
                            {...params}
                            label="Unit"
                            error={Boolean(fieldState.error)}
                            helperText={fieldState.error?.message ?? 'Optional'}
                          />
                        )}
                      />
                    )}
                  />
                </Stack>

                <Controller
                  name="date"
                  control={control}
                  render={({ field, fieldState }) => (
                    <DatePicker
                      label="Date"
                      value={field.value ? fromISODate(field.value) : null}
                      onChange={(value) =>
                        field.onChange(
                          value && !Number.isNaN(value.getTime()) ? toISODate(value) : '',
                        )
                      }
                      slotProps={{
                        textField: {
                          fullWidth: true,
                          onBlur: field.onBlur,
                          error: Boolean(fieldState.error),
                          helperText: fieldState.error?.message ?? ' ',
                        },
                      }}
                    />
                  )}
                />

                <Controller
                  name="categoryId"
                  control={control}
                  render={({ field, fieldState }) => (
                    <FormControl fullWidth error={Boolean(fieldState.error)}>
                      <InputLabel id="expense-category-label">Category</InputLabel>
                      <Select
                        labelId="expense-category-label"
                        label="Category"
                        value={field.value ?? ''}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                      >
                        {categories.map((category) => (
                          <MenuItem key={category.id} value={category.id}>
                            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                              <AppIcon iconKey={category.icon} size={18} color={category.color} />
                              <span>{category.name}</span>
                            </Stack>
                          </MenuItem>
                        ))}
                      </Select>
                      <FormHelperText>{fieldState.error?.message ?? ' '}</FormHelperText>
                    </FormControl>
                  )}
                />

                <Controller
                  name="paymentMethodId"
                  control={control}
                  render={({ field, fieldState }) => (
                    <FormControl fullWidth error={Boolean(fieldState.error)}>
                      <InputLabel id="expense-payment-label">Payment Method</InputLabel>
                      <Select
                        labelId="expense-payment-label"
                        label="Payment Method"
                        value={field.value ?? ''}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                      >
                        {paymentMethods.map((method) => (
                          <MenuItem key={method.id} value={method.id}>
                            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                              <AppIcon iconKey={method.icon} size={18} color={method.color} />
                              <span>{method.name}</span>
                            </Stack>
                          </MenuItem>
                        ))}
                      </Select>
                      <FormHelperText>{fieldState.error?.message ?? ' '}</FormHelperText>
                    </FormControl>
                  )}
                />

                <Controller
                  name="store"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Autocomplete
                      freeSolo
                      autoHighlight
                      handleHomeEndKeys
                      options={storeOptions}
                      value={field.value ?? ''}
                      onChange={(_event, value) => field.onChange(value ?? '')}
                      onInputChange={(_event, value) => field.onChange(value)}
                      onBlur={field.onBlur}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label="Store"
                          placeholder="e.g. Walmart, Publix, Amazon"
                          error={Boolean(fieldState.error)}
                          helperText={fieldState.error?.message ?? 'Optional'}
                        />
                      )}
                    />
                  )}
                />

                <TextField
                  label="Notes"
                  fullWidth
                  multiline
                  minRows={2}
                  error={Boolean(errors.notes)}
                  helperText={errors.notes?.message ?? 'Optional'}
                  {...register('notes')}
                />

                <Controller
                  name="excludeFromAnalysis"
                  control={control}
                  render={({ field }) => (
                    <FormControl>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={field.value !== true}
                            onChange={(event) => field.onChange(!event.target.checked)}
                            onBlur={field.onBlur}
                          />
                        }
                        label="Include in analysis"
                      />
                      <FormHelperText>
                        Turn off to keep this transaction as a record only — it stays out of
                        Analytics, the Dashboard and the Item Grid.
                      </FormHelperText>
                    </FormControl>
                  )}
                />

                <Controller
                  name="isOneTime"
                  control={control}
                  render={({ field }) => (
                    <FormControl>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={field.value === true}
                            onChange={(event) => field.onChange(event.target.checked)}
                            onBlur={field.onBlur}
                          />
                        }
                        label="One-time transaction"
                      />
                      <FormHelperText>
                        Mark a big or unusual purchase as one-time so it still counts toward your
                        totals, but shows up called out separately from your regular spending for
                        the period.
                      </FormHelperText>
                    </FormControl>
                  )}
                />
              </Stack>
            </LocalizationProvider>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={onClose} color="inherit" disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={pending}>
              {SUBMIT_LABEL[mode]}
            </Button>
          </DialogActions>
        </form>
      )}
    </Dialog>
  );
}

export default ExpenseFormDialog;
