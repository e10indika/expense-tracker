import { useId } from 'react';
import { Stack, Typography, useTheme } from '@mui/material';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartTooltip } from './ChartTooltip';

export interface TimeSeriesDatum {
  label: string;
  value: number;
  secondaryValue?: number;
  // Bucket key behind the point, passed back by onSelect.
  id?: string;
}

interface TimeSeriesChartProps {
  data: TimeSeriesDatum[];
  formatValue: (n: number) => string;
  variant?: 'line' | 'area';
  color?: string;
  seriesName?: string;
  secondaryColor?: string;
  secondarySeriesName?: string;
  onSelect?: (datum: TimeSeriesDatum) => void;
}

export function TimeSeriesChart({
  data,
  formatValue,
  variant = 'line',
  color,
  seriesName = 'Total',
  secondaryColor,
  secondarySeriesName,
  onSelect,
}: TimeSeriesChartProps) {
  const theme = useTheme();
  const gradientId = useId().replace(/:/g, '');

  if (data.length === 0) {
    return (
      <Stack sx={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Typography variant="body2" color="text.secondary">
          No data for this selection
        </Typography>
      </Stack>
    );
  }

  // Recharts reports the clicked category through the chart state, not the datum.
  const handleChartClick = (state: { activeTooltipIndex?: unknown }) => {
    if (!onSelect) return;
    const index = state?.activeTooltipIndex;
    const numeric = typeof index === 'number' ? index : Number(index);
    if (!Number.isInteger(numeric)) return;
    const datum = data[numeric];
    if (datum) onSelect(datum);
  };
  const chartProps = onSelect
    ? { onClick: handleChartClick, style: { cursor: 'pointer' } }
    : undefined;

  const strokeColor = color ?? theme.palette.primary.main;
  const secondaryStrokeColor = secondaryColor ?? theme.palette.secondary.main;
  const gridColor = theme.palette.divider;
  const tickColor = theme.palette.text.secondary;
  const axisTick = { fill: tickColor, fontSize: 12 };
  const showDots = data.length <= 31;

  const commonAxes = (
    <>
      <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
      <XAxis
        dataKey="label"
        tick={axisTick}
        stroke={gridColor}
        interval="preserveStartEnd"
        minTickGap={24}
        tickMargin={8}
      />
      <YAxis
        width={72}
        tick={axisTick}
        stroke={gridColor}
        tickFormatter={(value: number) => formatValue(value)}
      />
      <Tooltip
        cursor={{ stroke: strokeColor, strokeWidth: 1, strokeDasharray: '4 4' }}
        content={<ChartTooltip formatValue={formatValue} />}
      />
      {secondarySeriesName ? (
        <Legend
          verticalAlign="top"
          align="right"
          iconType="line"
          wrapperStyle={{ fontSize: 12 }}
        />
      ) : null}
    </>
  );

  const secondaryLine = secondarySeriesName ? (
    <Line
      type="monotone"
      dataKey="secondaryValue"
      name={secondarySeriesName}
      stroke={secondaryStrokeColor}
      strokeWidth={2}
      strokeDasharray="6 4"
      dot={false}
      activeDot={{ r: 4 }}
      isAnimationActive={false}
    />
  ) : null;

  return (
    <ResponsiveContainer width="100%" height="100%">
      {variant === 'area' ? (
        <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 0 }} {...chartProps}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={strokeColor} stopOpacity={0.35} />
              <stop offset="95%" stopColor={strokeColor} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          {commonAxes}
          <Area
            type="monotone"
            dataKey="value"
            name={seriesName}
            stroke={strokeColor}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
            dot={showDots ? { r: 2, strokeWidth: 0, fill: strokeColor } : false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
          {secondaryLine}
        </AreaChart>
      ) : (
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 0 }} {...chartProps}>
          {commonAxes}
          <Line
            type="monotone"
            dataKey="value"
            name={seriesName}
            stroke={strokeColor}
            strokeWidth={2}
            dot={showDots ? { r: 2, strokeWidth: 0, fill: strokeColor } : false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
          {secondaryLine}
        </LineChart>
      )}
    </ResponsiveContainer>
  );
}

export default TimeSeriesChart;
