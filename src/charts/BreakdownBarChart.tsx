import { useMemo } from 'react';
import { Stack, Typography, useTheme } from '@mui/material';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartTooltip } from './ChartTooltip';
import { seriesColor } from './palette';

export interface BarDatum {
  label: string;
  value: number;
  color?: string;
  // Stable identity of what the bar represents, passed back by onSelect.
  id?: string;
}

interface BreakdownBarChartProps {
  data: BarDatum[];
  formatValue: (n: number) => string;
  layout?: 'horizontal' | 'vertical';
  seriesName?: string;
  onSelect?: (datum: BarDatum) => void;
}

const truncate = (value: string, max: number): string =>
  value.length > max ? `${value.slice(0, max - 1)}…` : value;

export function BreakdownBarChart({
  data,
  formatValue,
  layout = 'horizontal',
  seriesName = 'Total',
  onSelect,
}: BreakdownBarChartProps) {
  const theme = useTheme();
  const total = useMemo(() => data.reduce((sum, d) => sum + d.value, 0), [data]);

  if (data.length === 0) {
    return (
      <Stack sx={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Typography variant="body2" color="text.secondary">
          No data for this selection
        </Typography>
      </Stack>
    );
  }

  const gridColor = theme.palette.divider;
  const tickColor = theme.palette.text.secondary;
  const axisTick = { fill: tickColor, fontSize: 12 };
  const isVertical = layout === 'vertical';

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={data}
        layout={layout}
        margin={{ top: 8, right: 12, bottom: 4, left: isVertical ? 8 : 0 }}
        barCategoryGap={isVertical ? '20%' : '24%'}
      >
        <CartesianGrid
          stroke={gridColor}
          horizontal={!isVertical}
          vertical={isVertical}
          strokeDasharray="3 3"
        />
        {isVertical ? (
          <>
            <XAxis
              type="number"
              tickFormatter={(value: number) => formatValue(value)}
              tick={axisTick}
              stroke={gridColor}
            />
            <YAxis
              type="category"
              dataKey="label"
              width={112}
              tick={axisTick}
              stroke={gridColor}
              tickFormatter={(value: string) => truncate(value, 16)}
            />
          </>
        ) : (
          <>
            <XAxis
              type="category"
              dataKey="label"
              interval={0}
              tick={axisTick}
              stroke={gridColor}
              tickFormatter={(value: string) => truncate(value, 12)}
            />
            <YAxis
              type="number"
              width={72}
              tickFormatter={(value: number) => formatValue(value)}
              tick={axisTick}
              stroke={gridColor}
            />
          </>
        )}
        <Tooltip
          cursor={{ fill: theme.palette.action.hover }}
          content={<ChartTooltip formatValue={formatValue} total={total} />}
        />
        <Bar
          dataKey="value"
          name={seriesName}
          radius={4}
          isAnimationActive={false}
          cursor={onSelect ? 'pointer' : undefined}
          onClick={(_datum, index: number) => {
            const entry = data[index];
            if (entry && onSelect) onSelect(entry);
          }}
        >
          {data.map((entry, index) => (
            <Cell key={entry.label} fill={entry.color ?? seriesColor(index)} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export default BreakdownBarChart;
