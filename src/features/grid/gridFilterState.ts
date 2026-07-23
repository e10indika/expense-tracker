import {
  addDaysISO,
  addMonthsISO,
  addWeeksISO,
  diffDaysISO,
  rangeMonthOf,
  rangeThisWeek,
  rangeWeekOf,
  todayISO,
} from '@/utils/date';

export type GridPeriod = 'thisWeek' | 'thisMonth' | 'custom';

export interface GridFilterState {
  period: GridPeriod;
  anchor: string;
  customFrom: string;
  customTo: string;
}

export const GRID_PERIOD_LABELS: Record<GridPeriod, string> = {
  thisWeek: 'Weekly',
  thisMonth: 'Monthly',
  custom: 'Custom Range',
};

export const GRID_PERIOD_ORDER: GridPeriod[] = ['thisWeek', 'thisMonth', 'custom'];

export const createDefaultGridFilter = (): GridFilterState => {
  const initial = rangeThisWeek();
  return {
    period: 'thisWeek',
    anchor: todayISO(),
    customFrom: initial.from,
    customTo: initial.to,
  };
};

const normalizedCustom = (state: GridFilterState): { from: string; to: string } => {
  const from = state.customFrom <= state.customTo ? state.customFrom : state.customTo;
  const to = state.customFrom <= state.customTo ? state.customTo : state.customFrom;
  return { from, to };
};

export const resolveGridRange = (state: GridFilterState): { from: string; to: string } => {
  switch (state.period) {
    case 'thisWeek':
      return rangeWeekOf(state.anchor);
    case 'thisMonth':
      return rangeMonthOf(state.anchor);
    case 'custom':
      return normalizedCustom(state);
  }
};

export const shiftGridPeriod = (state: GridFilterState, direction: 1 | -1): GridFilterState => {
  switch (state.period) {
    case 'thisWeek':
      return { ...state, anchor: addWeeksISO(state.anchor, direction) };
    case 'thisMonth':
      return { ...state, anchor: addMonthsISO(state.anchor, direction) };
    case 'custom': {
      const { from, to } = normalizedCustom(state);
      const span = diffDaysISO(from, to) + 1;
      return {
        ...state,
        customFrom: addDaysISO(from, direction * span),
        customTo: addDaysISO(to, direction * span),
      };
    }
  }
};

export const resetGridPeriod = (state: GridFilterState): GridFilterState => {
  if (state.period === 'custom') {
    const week = rangeThisWeek();
    return { ...state, anchor: todayISO(), customFrom: week.from, customTo: week.to };
  }
  return { ...state, anchor: todayISO() };
};
