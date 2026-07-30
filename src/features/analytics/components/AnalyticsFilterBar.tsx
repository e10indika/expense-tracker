import { useMemo } from 'react';
import {
  Card,
  CardContent,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { useCategories } from '@/features/categories/hooks/useCategories';
import { usePaymentMethods } from '@/features/paymentMethods/hooks/usePaymentMethods';
import { useExpenseSuggestions } from '@/features/expenses/hooks/useExpenses';
import { fromISODate, toISODate, todayISO } from '@/utils/date';
import { GRANULARITIES, PRESET_LABELS, PRESET_ORDER } from '../filterState';
import type { AnalyticsFilterState, RangePreset } from '../filterState';
import { MultiSelectFilter } from './MultiSelectFilter';
import type { MultiSelectOption } from './MultiSelectFilter';
import type { TimeGranularity } from '@/repositories';

interface AnalyticsFilterBarProps {
  value: AnalyticsFilterState;
  onChange: (next: AnalyticsFilterState) => void;
}

export function AnalyticsFilterBar({ value, onChange }: AnalyticsFilterBarProps) {
  const { data: categories } = useCategories();
  const { data: paymentMethods } = usePaymentMethods();
  const { data: suggestions } = useExpenseSuggestions();

  const categoryOptions = useMemo<MultiSelectOption[]>(
    () =>
      (categories ?? []).map((category) => ({
        value: category.id,
        label: category.name,
        icon: category.icon,
        color: category.color,
      })),
    [categories],
  );

  const paymentOptions = useMemo<MultiSelectOption[]>(
    () =>
      (paymentMethods ?? []).map((method) => ({
        value: method.id,
        label: method.name,
        icon: method.icon,
        color: method.color,
      })),
    [paymentMethods],
  );

  const storeOptions = useMemo<MultiSelectOption[]>(
    () => (suggestions?.stores ?? []).map((store) => ({ value: store, label: store })),
    [suggestions],
  );

  const update = (patch: Partial<AnalyticsFilterState>) => onChange({ ...value, ...patch });

  const handlePreset = (event: SelectChangeEvent) => {
    onChange({ ...value, preset: event.target.value as RangePreset });
  };

  const handleGranularity = (_event: unknown, next: TimeGranularity | null) => {
    if (next) update({ granularity: next });
  };

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent>
        <Grid container spacing={2} sx={{ alignItems: 'center' }}>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <FormControl fullWidth size="small">
              <InputLabel id="analytics-range-label">Date range</InputLabel>
              <Select
                labelId="analytics-range-label"
                label="Date range"
                value={value.preset}
                onChange={handlePreset}
              >
                {PRESET_ORDER.map((preset) => (
                  <MenuItem key={preset} value={preset}>
                    {PRESET_LABELS[preset]}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          {value.preset === 'custom' ? (
            <Grid size={{ xs: 12, md: 4 }}>
              <LocalizationProvider dateAdapter={AdapterDateFns}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <DatePicker
                    label="From"
                    value={value.customFrom ? fromISODate(value.customFrom) : null}
                    onChange={(next) =>
                      update({
                        customFrom:
                          next && !Number.isNaN(next.getTime()) ? toISODate(next) : todayISO(),
                      })
                    }
                    slotProps={{ textField: { size: 'small', fullWidth: true } }}
                  />
                  <DatePicker
                    label="To"
                    value={value.customTo ? fromISODate(value.customTo) : null}
                    onChange={(next) =>
                      update({
                        customTo:
                          next && !Number.isNaN(next.getTime()) ? toISODate(next) : todayISO(),
                      })
                    }
                    slotProps={{ textField: { size: 'small', fullWidth: true } }}
                  />
                </Stack>
              </LocalizationProvider>
            </Grid>
          ) : null}

          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <MultiSelectFilter
              id="analytics-category"
              label="Categories"
              options={categoryOptions}
              value={value.categoryIds}
              onChange={(next) => update({ categoryIds: next })}
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <MultiSelectFilter
              id="analytics-payment"
              label="Payment methods"
              options={paymentOptions}
              value={value.paymentMethodIds}
              onChange={(next) => update({ paymentMethodIds: next })}
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <MultiSelectFilter
              id="analytics-store"
              label="Stores"
              options={storeOptions}
              value={value.stores}
              onChange={(next) => update({ stores: next })}
            />
          </Grid>

          <Grid size={{ xs: 12 }}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              sx={{ alignItems: { sm: 'center' } }}
            >
              <Typography variant="body2" color="text.secondary">
                Trend granularity
              </Typography>
              <ToggleButtonGroup
                size="small"
                exclusive
                value={value.granularity}
                onChange={handleGranularity}
                aria-label="Trend granularity"
              >
                {GRANULARITIES.map((granularity) => (
                  <ToggleButton key={granularity} value={granularity} sx={{ px: 2, textTransform: 'capitalize' }}>
                    {granularity}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Stack>
          </Grid>
        </Grid>
      </CardContent>
    </Card>
  );
}

export default AnalyticsFilterBar;
