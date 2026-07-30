import { useCallback, useReducer } from 'react';
import type { ID } from '@/models/common';
import type {
  ExpenseFilter,
  ExpenseQuery,
  ExpenseSort,
} from '@/repositories/ExpenseRepository';
import {
  rangeLast7Days,
  rangeLast30Days,
  rangeThisMonth,
  rangeThisYear,
  rangeToday,
  rangeYesterday,
} from '@/utils/date';

export type DateRangePreset =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'last7'
  | 'last30'
  | 'thisMonth'
  | 'thisYear'
  | 'custom';

export type SortOption =
  | 'newest'
  | 'oldest'
  | 'highest'
  | 'lowest'
  | 'alpha'
  | 'category'
  | 'paymentMethod';

export type AnalysisFilterOption = 'all' | 'included' | 'skipped';

export interface ExpenseListFilters {
  search: string;
  datePreset: DateRangePreset;
  customFrom: string;
  customTo: string;
  categoryIds: ID[];
  paymentMethodIds: ID[];
  minAmount: string;
  maxAmount: string;
  analysis: AnalysisFilterOption;
}

export interface ExpenseListState {
  filters: ExpenseListFilters;
  sort: SortOption;
  page: number;
  pageSize: number;
}

export const PAGE_SIZE_OPTIONS: readonly number[] = [25, 50, 100];

export const SORT_OPTIONS: readonly { value: SortOption; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'highest', label: 'Highest Price' },
  { value: 'lowest', label: 'Lowest Price' },
  { value: 'alpha', label: 'Alphabetical (A–Z)' },
  { value: 'category', label: 'Category' },
  { value: 'paymentMethod', label: 'Payment Method' },
];

export const DATE_PRESET_OPTIONS: readonly { value: DateRangePreset; label: string }[] = [
  { value: 'all', label: 'All Time' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last7', label: 'Last 7 Days' },
  { value: 'last30', label: 'Last 30 Days' },
  { value: 'thisMonth', label: 'Current Month' },
  { value: 'thisYear', label: 'Current Year' },
  { value: 'custom', label: 'Custom Range' },
];

export const ANALYSIS_FILTER_OPTIONS: readonly { value: AnalysisFilterOption; label: string }[] = [
  { value: 'all', label: 'All Transactions' },
  { value: 'included', label: 'In Analysis' },
  { value: 'skipped', label: 'Skipped' },
];

const SORT_MAP: Record<SortOption, ExpenseSort> = {
  newest: { field: 'date', direction: 'desc' },
  oldest: { field: 'date', direction: 'asc' },
  highest: { field: 'amount', direction: 'desc' },
  lowest: { field: 'amount', direction: 'asc' },
  alpha: { field: 'item', direction: 'asc' },
  category: { field: 'category', direction: 'asc' },
  paymentMethod: { field: 'paymentMethod', direction: 'asc' },
};

export const INITIAL_FILTERS: ExpenseListFilters = {
  search: '',
  datePreset: 'all',
  customFrom: '',
  customTo: '',
  categoryIds: [],
  paymentMethodIds: [],
  minAmount: '',
  maxAmount: '',
  analysis: 'all',
};

const INITIAL_STATE: ExpenseListState = {
  filters: INITIAL_FILTERS,
  sort: 'newest',
  page: 0,
  pageSize: PAGE_SIZE_OPTIONS[0],
};

type Action =
  | { type: 'setSearch'; value: string }
  | { type: 'setDatePreset'; preset: DateRangePreset }
  | { type: 'setCustomRange'; from: string; to: string }
  | { type: 'setCategories'; ids: ID[] }
  | { type: 'setPaymentMethods'; ids: ID[] }
  | { type: 'setPriceRange'; min: string; max: string }
  | { type: 'setAnalysis'; analysis: AnalysisFilterOption }
  | { type: 'setSort'; sort: SortOption }
  | { type: 'setPage'; page: number }
  | { type: 'setPageSize'; pageSize: number }
  | { type: 'clearAll' };

function reducer(state: ExpenseListState, action: Action): ExpenseListState {
  switch (action.type) {
    case 'setSearch':
      return { ...state, filters: { ...state.filters, search: action.value }, page: 0 };
    case 'setDatePreset':
      return { ...state, filters: { ...state.filters, datePreset: action.preset }, page: 0 };
    case 'setCustomRange':
      return {
        ...state,
        filters: {
          ...state.filters,
          datePreset: 'custom',
          customFrom: action.from,
          customTo: action.to,
        },
        page: 0,
      };
    case 'setCategories':
      return { ...state, filters: { ...state.filters, categoryIds: action.ids }, page: 0 };
    case 'setPaymentMethods':
      return { ...state, filters: { ...state.filters, paymentMethodIds: action.ids }, page: 0 };
    case 'setPriceRange':
      return {
        ...state,
        filters: { ...state.filters, minAmount: action.min, maxAmount: action.max },
        page: 0,
      };
    case 'setAnalysis':
      return { ...state, filters: { ...state.filters, analysis: action.analysis }, page: 0 };
    case 'setSort':
      return { ...state, sort: action.sort, page: 0 };
    case 'setPage':
      return { ...state, page: action.page };
    case 'setPageSize':
      return { ...state, pageSize: action.pageSize, page: 0 };
    case 'clearAll':
      return { ...state, filters: INITIAL_FILTERS, page: 0 };
  }
}

export interface UseExpenseListStateResult {
  state: ExpenseListState;
  setSearch: (value: string) => void;
  setDatePreset: (preset: DateRangePreset) => void;
  setCustomRange: (from: string, to: string) => void;
  setCategories: (ids: ID[]) => void;
  setPaymentMethods: (ids: ID[]) => void;
  setPriceRange: (min: string, max: string) => void;
  setAnalysis: (analysis: AnalysisFilterOption) => void;
  setSort: (sort: SortOption) => void;
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
  clearAll: () => void;
}

export function useExpenseListState(): UseExpenseListStateResult {
  const [state, dispatch] = useReducer(reducer, INITIAL_STATE);

  const setSearch = useCallback((value: string) => dispatch({ type: 'setSearch', value }), []);
  const setDatePreset = useCallback(
    (preset: DateRangePreset) => dispatch({ type: 'setDatePreset', preset }),
    [],
  );
  const setCustomRange = useCallback(
    (from: string, to: string) => dispatch({ type: 'setCustomRange', from, to }),
    [],
  );
  const setCategories = useCallback(
    (ids: ID[]) => dispatch({ type: 'setCategories', ids }),
    [],
  );
  const setPaymentMethods = useCallback(
    (ids: ID[]) => dispatch({ type: 'setPaymentMethods', ids }),
    [],
  );
  const setPriceRange = useCallback(
    (min: string, max: string) => dispatch({ type: 'setPriceRange', min, max }),
    [],
  );
  const setAnalysis = useCallback(
    (analysis: AnalysisFilterOption) => dispatch({ type: 'setAnalysis', analysis }),
    [],
  );
  const setSort = useCallback((sort: SortOption) => dispatch({ type: 'setSort', sort }), []);
  const setPage = useCallback((page: number) => dispatch({ type: 'setPage', page }), []);
  const setPageSize = useCallback(
    (pageSize: number) => dispatch({ type: 'setPageSize', pageSize }),
    [],
  );
  const clearAll = useCallback(() => dispatch({ type: 'clearAll' }), []);

  return {
    state,
    setSearch,
    setDatePreset,
    setCustomRange,
    setCategories,
    setPaymentMethods,
    setPriceRange,
    setAnalysis,
    setSort,
    setPage,
    setPageSize,
    clearAll,
  };
}

function parseAmount(value: string): number | undefined {
  const trimmed = value.trim();
  if (trimmed.length === 0) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function resolveDateRange(filters: ExpenseListFilters): { from?: string; to?: string } | null {
  switch (filters.datePreset) {
    case 'all':
      return null;
    case 'today':
      return rangeToday();
    case 'yesterday':
      return rangeYesterday();
    case 'last7':
      return rangeLast7Days();
    case 'last30':
      return rangeLast30Days();
    case 'thisMonth':
      return rangeThisMonth();
    case 'thisYear':
      return rangeThisYear();
    case 'custom': {
      const from = filters.customFrom.trim();
      const to = filters.customTo.trim();
      if (!from && !to) return null;
      return { from: from || undefined, to: to || undefined };
    }
  }
}

export function buildExpenseQuery(state: ExpenseListState): ExpenseQuery {
  const { filters, sort, page, pageSize } = state;
  const filter: ExpenseFilter = {};

  const search = filters.search.trim();
  if (search.length > 0) filter.search = search;

  const range = resolveDateRange(filters);
  if (range) {
    if (range.from) filter.dateFrom = range.from;
    if (range.to) filter.dateTo = range.to;
  }

  if (filters.categoryIds.length > 0) filter.categoryIds = filters.categoryIds;
  if (filters.paymentMethodIds.length > 0) filter.paymentMethodIds = filters.paymentMethodIds;

  const min = parseAmount(filters.minAmount);
  if (min !== undefined) filter.minAmount = min;
  const max = parseAmount(filters.maxAmount);
  if (max !== undefined) filter.maxAmount = max;

  if (filters.analysis !== 'all') filter.analysis = filters.analysis;

  const hasFilter = Object.keys(filter).length > 0;

  return {
    filter: hasFilter ? filter : undefined,
    sort: SORT_MAP[sort],
    offset: page * pageSize,
    limit: pageSize,
  };
}

export function countActiveFilters(filters: ExpenseListFilters): number {
  let count = 0;
  if (filters.search.trim().length > 0) count += 1;
  if (filters.datePreset !== 'all') count += 1;
  if (filters.categoryIds.length > 0) count += 1;
  if (filters.paymentMethodIds.length > 0) count += 1;
  if (filters.minAmount.trim().length > 0 || filters.maxAmount.trim().length > 0) count += 1;
  if (filters.analysis !== 'all') count += 1;
  return count;
}

export function hasActiveFilters(filters: ExpenseListFilters): boolean {
  return countActiveFilters(filters) > 0;
}
