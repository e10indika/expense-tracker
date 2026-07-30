import {
  rangeLast7Days,
  rangeLast30Days,
  rangeThisWeek,
  rangeThisMonth,
  rangeThisYear,
} from '@/utils/date';
import type { ID } from '@/models/common';
import type { AnalyticsFilter, TimeGranularity } from '@/repositories';

export type RangePreset = 'last7' | 'last30' | 'thisWeek' | 'thisMonth' | 'thisYear' | 'custom';

export interface AnalyticsFilterState {
  preset: RangePreset;
  customFrom: string;
  customTo: string;
  categoryIds: ID[];
  paymentMethodIds: ID[];
  stores: string[];
  granularity: TimeGranularity;
}

export const PRESET_LABELS: Record<RangePreset, string> = {
  last7: 'Last 7 Days',
  last30: 'Last 30 Days',
  thisWeek: 'This Week',
  thisMonth: 'This Month',
  thisYear: 'This Year',
  custom: 'Custom',
};

export const PRESET_ORDER: RangePreset[] = [
  'last7',
  'last30',
  'thisWeek',
  'thisMonth',
  'thisYear',
  'custom',
];

export const GRANULARITIES: TimeGranularity[] = ['day', 'week', 'month', 'year'];

export const createDefaultFilterState = (): AnalyticsFilterState => {
  const initial = rangeLast30Days();
  return {
    preset: 'last30',
    customFrom: initial.from,
    customTo: initial.to,
    categoryIds: [],
    paymentMethodIds: [],
    stores: [],
    granularity: 'day',
  };
};

export const resolveRange = (state: AnalyticsFilterState): { from: string; to: string } => {
  switch (state.preset) {
    case 'last7':
      return rangeLast7Days();
    case 'last30':
      return rangeLast30Days();
    case 'thisWeek':
      return rangeThisWeek();
    case 'thisMonth':
      return rangeThisMonth();
    case 'thisYear':
      return rangeThisYear();
    case 'custom': {
      const from = state.customFrom <= state.customTo ? state.customFrom : state.customTo;
      const to = state.customFrom <= state.customTo ? state.customTo : state.customFrom;
      return { from, to };
    }
  }
};

export const toAnalyticsFilter = (state: AnalyticsFilterState): AnalyticsFilter => {
  const range = resolveRange(state);
  return {
    from: range.from,
    to: range.to,
    categoryIds: state.categoryIds.length > 0 ? state.categoryIds : undefined,
    paymentMethodIds: state.paymentMethodIds.length > 0 ? state.paymentMethodIds : undefined,
    stores: state.stores.length > 0 ? state.stores : undefined,
  };
};
