import {
  Button,
  Card,
  CardContent,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Typography,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import TodayIcon from '@mui/icons-material/Today';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { formatDisplayDate, fromISODate, toISODate, todayISO } from '@/utils/date';
import {
  GRID_PERIOD_LABELS,
  GRID_PERIOD_ORDER,
  resetGridPeriod,
  resolveGridRange,
  shiftGridPeriod,
} from '../gridFilterState';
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

  const range = resolveGridRange(value);
  const rangeLabel = `${formatDisplayDate(range.from, 'MMM d')} – ${formatDisplayDate(
    range.to,
    'MMM d, yyyy',
  )}`;

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent>
        <Grid container spacing={2} sx={{ alignItems: 'center' }}>
          <Grid size={{ xs: 12, sm: 'auto' }}>
            <FormControl size="small" sx={{ minWidth: 160 }}>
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

          <Grid size={{ xs: 12, sm: 'auto' }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <IconButton
                aria-label="Previous period"
                onClick={() => onChange(shiftGridPeriod(value, -1))}
              >
                <ChevronLeftIcon />
              </IconButton>
              <Typography
                variant="body2"
                sx={{ minWidth: 190, textAlign: 'center', fontWeight: 600 }}
              >
                {rangeLabel}
              </Typography>
              <IconButton
                aria-label="Next period"
                onClick={() => onChange(shiftGridPeriod(value, 1))}
              >
                <ChevronRightIcon />
              </IconButton>
              <Button
                size="small"
                startIcon={<TodayIcon />}
                onClick={() => onChange(resetGridPeriod(value))}
              >
                Today
              </Button>
            </Stack>
          </Grid>

          {value.period === 'custom' ? (
            <Grid size={{ xs: 12, md: 'auto' }}>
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
