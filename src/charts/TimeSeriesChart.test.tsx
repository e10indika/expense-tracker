import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TimeSeriesChart } from './TimeSeriesChart';

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  AreaChart: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  LineChart: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  CartesianGrid: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
  Legend: () => null,
  Area: ({ dataKey, name }: { dataKey: string; name: string }) => (
    <div data-testid={`area-${dataKey}`} data-name={name} />
  ),
  Line: ({ dataKey, name }: { dataKey: string; name: string }) => (
    <div data-testid={`line-${dataKey}`} data-name={name} />
  ),
}));

describe('TimeSeriesChart', () => {
  it('renders a secondary line over an area series', () => {
    render(
      <TimeSeriesChart
        data={[{ label: 'Sep 20', value: 60, secondaryValue: 20 }]}
        formatValue={String}
        variant="area"
        seriesName="Cumulative"
        secondarySeriesName="Daily average"
      />,
    );

    expect(screen.getByTestId('area-value')).toHaveAttribute('data-name', 'Cumulative');
    expect(screen.getByTestId('line-secondaryValue')).toHaveAttribute(
      'data-name',
      'Daily average',
    );
  });
});
