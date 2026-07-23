import {
  Card,
  CardContent,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  Stack,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { fromISODate, toISODate, todayISO } from '@/utils/date';
import { GRID_PERIOD_LABELS, GRID_PERIOD_ORDER } from '../gridFilterState';
import type { GridFilterState, GridPeriod } from '../gridFilterState';

interface GridFilterBarProps {
  value: GridFilterState;
  onChange: (next: GridFilterState) => void;
}

export function GridFilterBar({ value, onChange }: GridFilterBarProps) {
  const update = (patch: Partial<GridFilterState>) => onChange({ ...value, ...patch });

  const handlePeriod = (event: SelectChangeEvent) => {
    onChange({ ...value, period: event.target.value as GridPeriod });
  };

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent>
        <Grid container spacing={2} sx={{ alignItems: 'center' }}>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <FormControl fullWidth size="small">
              <InputLabel id="grid-period-label">Period</InputLabel>
              <Select
                labelId="grid-period-label"
                label="Period"
                value={value.period}
                onChange={handlePeriod}
              >
                {GRID_PERIOD_ORDER.map((period) => (
                  <MenuItem key={period} value={period}>
                    {GRID_PERIOD_LABELS[period]}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          {value.period === 'custom' ? (
            <Grid size={{ xs: 12, md: 5 }}>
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
        </Grid>
      </CardContent>
    </Card>
  );
}

export default GridFilterBar;
