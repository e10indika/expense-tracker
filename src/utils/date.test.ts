import { describe, it, expect } from 'vitest';
import {
  fromISODate,
  toISODate,
  todayISO,
  formatDisplayDate,
  rangeToday,
  rangeThisMonth,
  rangeThisYear,
  rangeLast7Days,
} from './date';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

describe('toISODate / fromISODate', () => {
  it('formats a Date to a yyyy-MM-dd string', () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(toISODate(new Date(2026, 11, 31))).toBe('2026-12-31');
  });

  it('round-trips an ISO string', () => {
    expect(toISODate(fromISODate('2026-07-22'))).toBe('2026-07-22');
  });

  it('todayISO produces a valid ISO date', () => {
    expect(todayISO()).toMatch(ISO);
  });
});

describe('formatDisplayDate', () => {
  it('formats using the given token', () => {
    expect(formatDisplayDate('2026-03-15', 'yyyy-MM-dd')).toBe('2026-03-15');
    expect(formatDisplayDate('2026-03-15', 'dd/MM/yyyy')).toBe('15/03/2026');
  });
});

describe('date range presets', () => {
  it('rangeToday has equal, valid from/to', () => {
    const r = rangeToday();
    expect(r.from).toMatch(ISO);
    expect(r.from).toBe(r.to);
  });

  it('rangeLast7Days spans from <= to', () => {
    const r = rangeLast7Days();
    expect(r.from <= r.to).toBe(true);
  });

  it('rangeThisMonth starts on the first of the month', () => {
    const r = rangeThisMonth();
    expect(r.from).toMatch(/^\d{4}-\d{2}-01$/);
    expect(r.from <= r.to).toBe(true);
  });

  it('rangeThisYear spans Jan 1 to Dec 31', () => {
    const r = rangeThisYear();
    expect(r.from).toMatch(/-01-01$/);
    expect(r.to).toMatch(/-12-31$/);
  });
});
