import { rangeThisWeek, rangeThisMonth } from '@/utils/date';

export type GridPeriod = 'thisWeek' | 'thisMonth' | 'custom';

export interface GridFilterState {
  period: GridPeriod;
  customFrom: string;
  customTo: string;
}

export const GRID_PERIOD_LABELS: Record<GridPeriod, string> = {
  thisWeek: 'Weekly (This Week)',
  thisMonth: 'Monthly (This Month)',
  custom: 'Custom Range',
};

export const GRID_PERIOD_ORDER: GridPeriod[] = ['thisWeek', 'thisMonth', 'custom'];

export const createDefaultGridFilter = (): GridFilterState => {
  const initial = rangeThisWeek();
  return { period: 'thisWeek', customFrom: initial.from, customTo: initial.to };
};

export const resolveGridRange = (state: GridFilterState): { from: string; to: string } => {
  switch (state.period) {
    case 'thisWeek':
      return rangeThisWeek();
    case 'thisMonth':
      return rangeThisMonth();
    case 'custom': {
      const from = state.customFrom <= state.customTo ? state.customFrom : state.customTo;
      const to = state.customFrom <= state.customTo ? state.customTo : state.customFrom;
      return { from, to };
    }
  }
};
