import {
  Box,
  Card,
  CardContent,
  Checkbox,
  Chip,
  FormControl,
  Grid,
  InputLabel,
  ListItemText,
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
import { AppIcon } from '@/components/common/AppIcon';
import { useCategories } from '@/features/categories/hooks/useCategories';
import { usePaymentMethods } from '@/features/paymentMethods/hooks/usePaymentMethods';
import { fromISODate, toISODate, todayISO } from '@/utils/date';
import { GRANULARITIES, PRESET_LABELS, PRESET_ORDER } from '../filterState';
import type { AnalyticsFilterState, RangePreset } from '../filterState';
import type { TimeGranularity } from '@/repositories';

interface AnalyticsFilterBarProps {
  value: AnalyticsFilterState;
  onChange: (next: AnalyticsFilterState) => void;
}

export function AnalyticsFilterBar({ value, onChange }: AnalyticsFilterBarProps) {
  const { data: categories } = useCategories();
  const { data: paymentMethods } = usePaymentMethods();
  const categoryList = categories ?? [];
  const paymentList = paymentMethods ?? [];

  const update = (patch: Partial<AnalyticsFilterState>) => onChange({ ...value, ...patch });

  const handlePreset = (event: SelectChangeEvent) => {
    onChange({ ...value, preset: event.target.value as RangePreset });
  };

  const handleCategories = (event: SelectChangeEvent<string[]>) => {
    const next = event.target.value;
    update({ categoryIds: typeof next === 'string' ? next.split(',') : next });
  };

  const handlePayments = (event: SelectChangeEvent<string[]>) => {
    const next = event.target.value;
    update({ paymentMethodIds: typeof next === 'string' ? next.split(',') : next });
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
            <FormControl fullWidth size="small">
              <InputLabel id="analytics-category-label">Categories</InputLabel>
              <Select
                labelId="analytics-category-label"
                label="Categories"
                multiple
                value={value.categoryIds}
                onChange={handleCategories}
                renderValue={(selected) =>
                  selected.length === 0 ? (
                    'All'
                  ) : (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {selected.map((id) => {
                        const category = categoryList.find((c) => c.id === id);
                        return (
                          <Chip
                            key={id}
                            size="small"
                            label={category?.name ?? 'Unknown'}
                            sx={{ borderColor: `${category?.color ?? '#999'}66` }}
                            variant="outlined"
                          />
                        );
                      })}
                    </Box>
                  )
                }
              >
                {categoryList.map((category) => (
                  <MenuItem key={category.id} value={category.id}>
                    <Checkbox checked={value.categoryIds.includes(category.id)} />
                    <Box component="span" sx={{ display: 'inline-flex', mr: 1 }}>
                      <AppIcon iconKey={category.icon} size={18} color={category.color} />
                    </Box>
                    <ListItemText primary={category.name} />
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <FormControl fullWidth size="small">
              <InputLabel id="analytics-payment-label">Payment methods</InputLabel>
              <Select
                labelId="analytics-payment-label"
                label="Payment methods"
                multiple
                value={value.paymentMethodIds}
                onChange={handlePayments}
                renderValue={(selected) =>
                  selected.length === 0 ? (
                    'All'
                  ) : (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {selected.map((id) => {
                        const method = paymentList.find((p) => p.id === id);
                        return (
                          <Chip key={id} size="small" label={method?.name ?? 'Unknown'} variant="outlined" />
                        );
                      })}
                    </Box>
                  )
                }
              >
                {paymentList.map((method) => (
                  <MenuItem key={method.id} value={method.id}>
                    <Checkbox checked={value.paymentMethodIds.includes(method.id)} />
                    <Box component="span" sx={{ display: 'inline-flex', mr: 1 }}>
                      <AppIcon iconKey={method.icon} size={18} color={method.color} />
                    </Box>
                    <ListItemText primary={method.name} />
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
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
