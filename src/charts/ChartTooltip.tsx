import { Box, Paper, Stack, Typography } from '@mui/material';

export interface ChartTooltipEntry {
  name?: string | number;
  value?: number | string;
  color?: string;
  payload?: Record<string, unknown>;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: ChartTooltipEntry[];
  label?: string | number;
  formatValue: (n: number) => string;
  showLabel?: boolean;
  total?: number;
}

const asNumber = (value: number | string | undefined): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

export function ChartTooltip({
  active,
  payload,
  label,
  formatValue,
  showLabel = true,
  total,
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <Paper
      elevation={6}
      sx={{
        px: 1.5,
        py: 1,
        borderRadius: 2,
        minWidth: 120,
        pointerEvents: 'none',
      }}
    >
      {showLabel && label !== undefined && label !== '' ? (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
          {label}
        </Typography>
      ) : null}
      <Stack spacing={0.5}>
        {payload.map((entry, index) => {
          const numeric = asNumber(entry.value);
          const percent =
            total && total > 0 && numeric !== null
              ? ` (${Math.round((numeric / total) * 100)}%)`
              : '';
          return (
            <Stack
              key={`${entry.name ?? 'series'}-${index}`}
              direction="row"
              spacing={1}
              sx={{ alignItems: 'center' }}
            >
              <Box
                sx={{
                  width: 10,
                  height: 10,
                  borderRadius: '2px',
                  flexShrink: 0,
                  bgcolor: entry.color ?? 'text.primary',
                }}
              />
              <Typography variant="body2" sx={{ fontWeight: 500 }}>
                {entry.name !== undefined && entry.name !== '' ? `${entry.name}: ` : ''}
                {numeric !== null ? `${formatValue(numeric)}${percent}` : String(entry.value ?? '')}
              </Typography>
            </Stack>
          );
        })}
      </Stack>
    </Paper>
  );
}

export default ChartTooltip;
