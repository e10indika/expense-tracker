import { CloudStorageCard } from '../components/CloudStorageCard';
import { useMemo, useRef, useState } from 'react';
import type { ChangeEvent, MouseEvent } from 'react';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  Divider,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import DownloadIcon from '@mui/icons-material/FileDownloadOutlined';
import UploadIcon from '@mui/icons-material/FileUploadOutlined';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweepOutlined';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import { useQueryClient } from '@tanstack/react-query';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { ImportSummaryDialog } from '../components/ImportSummaryDialog';
import { useThemeMode } from '@/app/providers/ThemeModeProvider';
import { useSnackbar } from '@/app/providers/SnackbarProvider';
import { useSettings, useUpdateSettings } from '@/hooks/useSettings';
import { useRepositories } from '@/hooks/useRepositories';
import { useCategories } from '@/features/categories/hooks/useCategories';
import { usePaymentMethods } from '@/features/paymentMethods/hooks/usePaymentMethods';
import { CURRENCIES, findCurrency } from '@/constants/currencies';
import { formatDisplayDate, todayISO } from '@/utils/date';
import type { ID } from '@/models/common';
import type { ThemeMode } from '@/models/settings';
import { exportBackupJson, exportExpensesCsv } from '@/services/exportService';
import { importBackupFromJson, importExpensesFromCsv } from '@/services/importService';
import type { ImportSummary } from '@/services/importService';
import { clearAllExpenses, resetApplication } from '@/services/maintenanceService';

const DATE_FORMAT_PRESETS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'yyyy-MM-dd', label: 'ISO — 2026-07-22' },
  { value: 'dd/MM/yyyy', label: 'Day/Month/Year — 22/07/2026' },
  { value: 'MM/dd/yyyy', label: 'Month/Day/Year — 07/22/2026' },
  { value: 'dd MMM yyyy', label: 'Short — 22 Jul 2026' },
  { value: 'MMM d, yyyy', label: 'Medium — Jul 22, 2026' },
  { value: 'EEEE, d MMMM yyyy', label: 'Long — Wednesday, 22 July 2026' },
];

const previewDate = (fmt: string): string => {
  try {
    return formatDisplayDate(todayISO(), fmt);
  } catch {
    return '';
  }
};

export function SettingsPage() {
  const settingsQuery = useSettings();
  const updateSettings = useUpdateSettings();
  const { mode, setMode } = useThemeMode();
  const { notify } = useSnackbar();
  const queryClient = useQueryClient();
  const repos = useRepositories();
  const categoriesQuery = useCategories();
  const paymentMethodsQuery = usePaymentMethods();

  const settings = settingsQuery.data;
  const categories = categoriesQuery.data;
  const paymentMethods = paymentMethodsQuery.data;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [pendingJsonText, setPendingJsonText] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const nameMaps = useMemo(() => {
    const categoryNameById = new Map<ID, string>();
    for (const category of categories ?? []) categoryNameById.set(category.id, category.name);
    const paymentNameById = new Map<ID, string>();
    for (const method of paymentMethods ?? []) paymentNameById.set(method.id, method.name);
    return { categoryNameById, paymentNameById };
  }, [categories, paymentMethods]);

  const dateFormatOptions = useMemo(() => {
    const options = [...DATE_FORMAT_PRESETS];
    if (settings && !options.some((option) => option.value === settings.dateFormat)) {
      options.push({
        value: settings.dateFormat,
        label: `Custom — ${previewDate(settings.dateFormat)}`,
      });
    }
    return options;
  }, [settings]);

  const showSummary = (summary: ImportSummary) => {
    setImportSummary(summary);
    setSummaryOpen(true);
  };

  const handleThemeChange = (_event: MouseEvent<HTMLElement>, next: ThemeMode | null) => {
    if (next) setMode(next);
  };

  const handleCurrencyChange = (event: SelectChangeEvent) => {
    if (!settings) return;
    const code = event.target.value;
    const currency = findCurrency(code);
    updateSettings.mutate({
      currency: code,
      decimalPrecision: currency ? currency.decimals : settings.decimalPrecision,
    });
  };

  const handleDecimalChange = (event: SelectChangeEvent) => {
    updateSettings.mutate({ decimalPrecision: Number(event.target.value) });
  };

  const handleDateFormatChange = (event: SelectChangeEvent) => {
    updateSettings.mutate({ dateFormat: event.target.value });
  };

  const handleDefaultCategoryChange = (event: SelectChangeEvent) => {
    const value = event.target.value;
    updateSettings.mutate({ defaultCategoryId: value === '' ? null : value });
  };

  const handleDefaultPaymentChange = (event: SelectChangeEvent) => {
    const value = event.target.value;
    updateSettings.mutate({ defaultPaymentMethodId: value === '' ? null : value });
  };

  const handleIncludeExcludedChange = (event: ChangeEvent<HTMLInputElement>) => {
    updateSettings.mutate({ includeExcludedInAnalysis: event.target.checked });
  };

  const runExportCsv = async () => {
    setBusy(true);
    try {
      await exportExpensesCsv(repos, nameMaps.categoryNameById, nameMaps.paymentNameById);
      notify({ message: 'Expenses exported as CSV', severity: 'success' });
    } catch (error) {
      notify({
        message: error instanceof Error ? error.message : 'Could not export CSV',
        severity: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const runExportJson = async () => {
    setBusy(true);
    try {
      await exportBackupJson(repos);
      notify({ message: 'Backup exported as JSON', severity: 'success' });
    } catch (error) {
      notify({
        message: error instanceof Error ? error.message : 'Could not export backup',
        severity: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const runCsvImport = async (text: string) => {
    setBusy(true);
    try {
      const summary = await importExpensesFromCsv(text, repos);
      await queryClient.invalidateQueries();
      showSummary(summary);
      notify({
        message: `Imported ${summary.imported} expense(s)`,
        severity: summary.skipped > 0 ? 'warning' : 'success',
      });
    } catch (error) {
      notify({
        message: error instanceof Error ? error.message : 'CSV import failed',
        severity: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const runJsonImport = async () => {
    const text = pendingJsonText;
    setPendingJsonText(null);
    if (text === null) return;
    setBusy(true);
    try {
      const summary = await importBackupFromJson(text, repos);
      await queryClient.invalidateQueries();
      showSummary(summary);
      notify({ message: 'Backup restored', severity: 'success' });
    } catch (error) {
      notify({
        message: error instanceof Error ? error.message : 'Backup restore failed',
        severity: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const name = file.name.toLowerCase();
    let text: string;
    try {
      text = await file.text();
    } catch {
      notify({ message: 'Could not read the selected file', severity: 'error' });
      return;
    }
    if (name.endsWith('.json')) {
      setPendingJsonText(text);
      return;
    }
    if (name.endsWith('.csv')) {
      await runCsvImport(text);
      return;
    }
    notify({ message: 'Unsupported file type. Choose a .csv or .json file.', severity: 'error' });
  };

  const runClearExpenses = async () => {
    setConfirmClear(false);
    setBusy(true);
    try {
      await clearAllExpenses(repos);
      await queryClient.invalidateQueries();
      notify({ message: 'All expenses cleared', severity: 'success' });
    } catch (error) {
      notify({
        message: error instanceof Error ? error.message : 'Could not clear expenses',
        severity: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const runReset = async () => {
    setConfirmReset(false);
    setBusy(true);
    try {
      await resetApplication(repos);
      setMode('system');
      await queryClient.invalidateQueries();
      notify({ message: 'Application reset to defaults', severity: 'success' });
    } catch (error) {
      notify({
        message: error instanceof Error ? error.message : 'Could not reset the application',
        severity: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  if (settingsQuery.isLoading) {
    return <LoadingState label="Loading settings…" />;
  }

  if (settingsQuery.isError || !settings) {
    return (
      <ErrorState
        message={settingsQuery.error instanceof Error ? settingsQuery.error.message : undefined}
        onRetry={() => void settingsQuery.refetch()}
      />
    );
  }

  return (
    <>
      <Stack spacing={3}>
        <CloudStorageCard />
        <Card>
          <CardHeader title="Appearance" subheader="Choose how the app looks" />
          <Divider />
          <CardContent>
            <ToggleButtonGroup
              exclusive
              color="primary"
              value={mode}
              onChange={handleThemeChange}
              aria-label="Theme mode"
            >
              <ToggleButton value="light">Light</ToggleButton>
              <ToggleButton value="dark">Dark</ToggleButton>
              <ToggleButton value="system">System</ToggleButton>
            </ToggleButtonGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Regional & format" subheader="Currency, precision and dates" />
          <Divider />
          <CardContent>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth>
                  <InputLabel id="currency-label">Currency</InputLabel>
                  <Select
                    labelId="currency-label"
                    label="Currency"
                    value={settings.currency}
                    onChange={handleCurrencyChange}
                  >
                    {CURRENCIES.map((currency) => (
                      <MenuItem key={currency.code} value={currency.code}>
                        {currency.code} · {currency.symbol} · {currency.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth>
                  <InputLabel id="decimal-label">Decimal precision</InputLabel>
                  <Select
                    labelId="decimal-label"
                    label="Decimal precision"
                    value={String(settings.decimalPrecision)}
                    onChange={handleDecimalChange}
                  >
                    {[0, 1, 2, 3].map((value) => (
                      <MenuItem key={value} value={String(value)}>
                        {value}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              <Grid size={{ xs: 12 }}>
                <FormControl fullWidth>
                  <InputLabel id="date-format-label">Date format</InputLabel>
                  <Select
                    labelId="date-format-label"
                    label="Date format"
                    value={settings.dateFormat}
                    onChange={handleDateFormatChange}
                  >
                    {dateFormatOptions.map((option) => (
                      <MenuItem key={option.value} value={option.value}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  Today looks like: <strong>{previewDate(settings.dateFormat)}</strong>
                </Typography>
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Defaults" subheader="Pre-fill new expenses" />
          <Divider />
          <CardContent>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth>
                  <InputLabel id="default-category-label">Default category</InputLabel>
                  <Select
                    labelId="default-category-label"
                    label="Default category"
                    value={settings.defaultCategoryId ?? ''}
                    onChange={handleDefaultCategoryChange}
                  >
                    <MenuItem value="">
                      <em>None</em>
                    </MenuItem>
                    {(categories ?? []).map((category) => (
                      <MenuItem key={category.id} value={category.id}>
                        {category.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth>
                  <InputLabel id="default-payment-label">Default payment method</InputLabel>
                  <Select
                    labelId="default-payment-label"
                    label="Default payment method"
                    value={settings.defaultPaymentMethodId ?? ''}
                    onChange={handleDefaultPaymentChange}
                  >
                    <MenuItem value="">
                      <em>None</em>
                    </MenuItem>
                    {(paymentMethods ?? []).map((method) => (
                      <MenuItem key={method.id} value={method.id}>
                        {method.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Analysis"
            subheader="Admin override for how skipped transactions are counted"
          />
          <Divider />
          <CardContent>
            <FormControl>
              <FormControlLabel
                control={
                  <Switch
                    checked={settings.includeExcludedInAnalysis === true}
                    onChange={handleIncludeExcludedChange}
                  />
                }
                label="Include excluded transactions in analysis"
              />
              <FormHelperText>
                When on, expenses marked "Skip analysis" still count toward every total, chart and
                pivot in Analytics, the Dashboard and the Item Grid — without changing any
                individual transaction. Turn it off to go back to excluding them.
              </FormHelperText>
            </FormControl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Backup & restore" subheader="Export your data or bring it back" />
          <Divider />
          <CardContent>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ flexWrap: 'wrap' }}>
              <Button
                variant="outlined"
                startIcon={<DownloadIcon />}
                disabled={busy}
                onClick={() => void runExportCsv()}
              >
                Export CSV
              </Button>
              <Button
                variant="outlined"
                startIcon={<DownloadIcon />}
                disabled={busy}
                onClick={() => void runExportJson()}
              >
                Export JSON
              </Button>
              <Button
                variant="contained"
                startIcon={<UploadIcon />}
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                Import…
              </Button>
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
              Import a <strong>.csv</strong> to append expenses, or a <strong>.json</strong> backup
              to replace all data.
            </Typography>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json"
              hidden
              onChange={(event) => void handleFileChange(event)}
            />
          </CardContent>
        </Card>

        <Card variant="outlined" sx={{ borderColor: 'error.main' }}>
          <CardHeader
            title={
              <Typography variant="h6" color="error">
                Danger zone
              </Typography>
            }
            subheader="These actions cannot be undone"
          />
          <Divider />
          <CardContent>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ flexWrap: 'wrap' }}>
              <Button
                variant="outlined"
                color="error"
                startIcon={<DeleteSweepIcon />}
                disabled={busy}
                onClick={() => setConfirmClear(true)}
              >
                Clear all expenses
              </Button>
              <Button
                variant="contained"
                color="error"
                startIcon={<RestartAltIcon />}
                disabled={busy}
                onClick={() => setConfirmReset(true)}
              >
                Reset application
              </Button>
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
              <strong>Clear all expenses</strong> removes only your expense records.{' '}
              <strong>Reset application</strong> wipes everything and restores the default
              categories, payment methods and settings.
            </Typography>
          </CardContent>
        </Card>
      </Stack>

      <ConfirmDialog
        open={pendingJsonText !== null}
        title="Replace all data?"
        message="Restoring this backup replaces ALL current expenses, categories, payment methods and settings. This cannot be undone."
        confirmLabel="Replace"
        destructive
        onConfirm={() => void runJsonImport()}
        onCancel={() => setPendingJsonText(null)}
      />

      <ConfirmDialog
        open={confirmClear}
        title="Clear all expenses?"
        message="Every expense record will be permanently deleted. Categories, payment methods and settings are kept."
        confirmLabel="Clear expenses"
        destructive
        onConfirm={() => void runClearExpenses()}
        onCancel={() => setConfirmClear(false)}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Reset the application?"
        message="All data is wiped and defaults are restored. This cannot be undone."
        confirmLabel="Reset everything"
        destructive
        onConfirm={() => void runReset()}
        onCancel={() => setConfirmReset(false)}
      />

      <ImportSummaryDialog
        open={summaryOpen}
        summary={importSummary}
        onClose={() => setSummaryOpen(false)}
      />
    </>
  );
}

export default SettingsPage;
