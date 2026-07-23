import { useMemo } from 'react';
import { Box, Stack, Typography, useTheme } from '@mui/material';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ChartTooltip } from './ChartTooltip';

export interface PieDatum {
  id: string;
  label: string;
  value: number;
  color: string;
}

interface CategoryPieChartProps {
  data: PieDatum[];
  formatValue: (n: number) => string;
}

export function CategoryPieChart({ data, formatValue }: CategoryPieChartProps) {
  const theme = useTheme();
  const total = useMemo(() => data.reduce((sum, d) => sum + d.value, 0), [data]);

  if (data.length === 0 || total <= 0) {
    return (
      <Stack sx={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Typography variant="body2" color="text.secondary">
          No data for this selection
        </Typography>
      </Stack>
    );
  }

  return (
    <Stack sx={{ height: '100%', minHeight: 0 }}>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              innerRadius="55%"
              outerRadius="82%"
              paddingAngle={data.length > 1 ? 2 : 0}
              stroke={theme.palette.background.paper}
              strokeWidth={2}
              isAnimationActive={false}
            >
              {data.map((entry) => (
                <Cell key={entry.id} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              content={
                <ChartTooltip formatValue={formatValue} total={total} showLabel={false} />
              }
            />
          </PieChart>
        </ResponsiveContainer>
      </Box>

      <Box
        component="ul"
        sx={{
          listStyle: 'none',
          m: 0,
          mt: 1,
          p: 0,
          maxHeight: 96,
          overflowY: 'auto',
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
          columnGap: 2,
          rowGap: 0.5,
        }}
      >
        {data.map((entry) => {
          const percent = total > 0 ? Math.round((entry.value / total) * 100) : 0;
          return (
            <Stack
              key={entry.id}
              component="li"
              direction="row"
              spacing={1}
              sx={{ alignItems: 'center', minWidth: 0 }}
            >
              <Box
                sx={{
                  width: 10,
                  height: 10,
                  borderRadius: '2px',
                  flexShrink: 0,
                  bgcolor: entry.color,
                }}
              />
              <Typography variant="caption" sx={{ flex: 1, minWidth: 0 }} noWrap title={entry.label}>
                {entry.label}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                {formatValue(entry.value)} · {percent}%
              </Typography>
            </Stack>
          );
        })}
      </Box>
    </Stack>
  );
}

export default CategoryPieChart;
