import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import {
  useExpenseListState,
  buildExpenseQuery,
  countActiveFilters,
  hasActiveFilters,
  INITIAL_FILTERS,
} from './useExpenseListState';
import type { ExpenseListState } from './useExpenseListState';

const baseState: ExpenseListState = {
  filters: INITIAL_FILTERS,
  sort: 'newest',
  page: 0,
  pageSize: 25,
};

describe('buildExpenseQuery', () => {
  it('maps defaults: no filter, newest sort, first page', () => {
    const q = buildExpenseQuery(baseState);
    expect(q.filter).toBeUndefined();
    expect(q.sort).toEqual({ field: 'date', direction: 'desc' });
    expect(q.offset).toBe(0);
    expect(q.limit).toBe(25);
  });

  it('maps search + category filter and computes offset', () => {
    const state: ExpenseListState = {
      ...baseState,
      filters: { ...INITIAL_FILTERS, search: 'coffee', categoryIds: ['c1'] },
      page: 2,
    };
    const q = buildExpenseQuery(state);
    expect(q.filter?.search).toBe('coffee');
    expect(q.filter?.categoryIds).toEqual(['c1']);
    expect(q.offset).toBe(50);
  });

  it('maps a date preset to dateFrom/dateTo', () => {
    const state: ExpenseListState = {
      ...baseState,
      filters: { ...INITIAL_FILTERS, datePreset: 'thisMonth' },
    };
    const q = buildExpenseQuery(state);
    expect(q.filter?.dateFrom).toMatch(/^\d{4}-\d{2}-01$/);
    expect(q.filter?.dateTo).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('maps sort options to repository sort', () => {
    expect(buildExpenseQuery({ ...baseState, sort: 'highest' }).sort).toEqual({
      field: 'amount',
      direction: 'desc',
    });
    expect(buildExpenseQuery({ ...baseState, sort: 'category' }).sort).toEqual({
      field: 'category',
      direction: 'asc',
    });
  });
});

describe('countActiveFilters / hasActiveFilters', () => {
  it('reports none for the initial filters', () => {
    expect(countActiveFilters(INITIAL_FILTERS)).toBe(0);
    expect(hasActiveFilters(INITIAL_FILTERS)).toBe(false);
  });

  it('counts each active filter group once', () => {
    const filters = { ...INITIAL_FILTERS, search: 'x', categoryIds: ['a'], minAmount: '5' };
    expect(countActiveFilters(filters)).toBe(3);
    expect(hasActiveFilters(filters)).toBe(true);
  });
});

describe('useExpenseListState reducer', () => {
  it('resets the page to 0 when a filter changes', () => {
    const { result } = renderHook(() => useExpenseListState());
    act(() => result.current.setPage(3));
    expect(result.current.state.page).toBe(3);
    act(() => result.current.setSearch('coffee'));
    expect(result.current.state.page).toBe(0);
    expect(result.current.state.filters.search).toBe('coffee');
  });

  it('clearAll restores the default filters', () => {
    const { result } = renderHook(() => useExpenseListState());
    act(() => result.current.setDatePreset('thisYear'));
    act(() => result.current.clearAll());
    expect(result.current.state.filters.datePreset).toBe('all');
  });
});
