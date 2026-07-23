import {
  format,
  parseISO,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  subDays,
  addDays,
  addWeeks,
  addMonths,
  differenceInCalendarDays,
} from 'date-fns';

export interface DateRange {
  from: string;
  to: string;
}

const ISO_DATE = 'yyyy-MM-dd';

export const toISODate = (d: Date): string => format(d, ISO_DATE);

export const todayISO = (): string => toISODate(new Date());

export const fromISODate = (s: string): Date => parseISO(s);

export const formatDisplayDate = (iso: string, fmt: string): string => format(parseISO(iso), fmt);

export const rangeToday = (): DateRange => {
  const iso = toISODate(new Date());
  return { from: iso, to: iso };
};

export const rangeYesterday = (): DateRange => {
  const iso = toISODate(subDays(new Date(), 1));
  return { from: iso, to: iso };
};

export const rangeLast7Days = (): DateRange => {
  const now = new Date();
  return { from: toISODate(subDays(now, 6)), to: toISODate(now) };
};

export const rangeLast30Days = (): DateRange => {
  const now = new Date();
  return { from: toISODate(subDays(now, 29)), to: toISODate(now) };
};

export const rangeThisWeek = (): DateRange => {
  const now = new Date();
  return {
    from: toISODate(startOfWeek(now, { weekStartsOn: 1 })),
    to: toISODate(endOfWeek(now, { weekStartsOn: 1 })),
  };
};

export const rangeThisMonth = (): DateRange => {
  const now = new Date();
  return { from: toISODate(startOfMonth(now)), to: toISODate(endOfMonth(now)) };
};

export const rangeThisYear = (): DateRange => {
  const now = new Date();
  return { from: toISODate(startOfYear(now)), to: toISODate(endOfYear(now)) };
};

export const rangeWeekOf = (iso: string): DateRange => {
  const d = parseISO(iso);
  return {
    from: toISODate(startOfWeek(d, { weekStartsOn: 1 })),
    to: toISODate(endOfWeek(d, { weekStartsOn: 1 })),
  };
};

export const rangeMonthOf = (iso: string): DateRange => {
  const d = parseISO(iso);
  return { from: toISODate(startOfMonth(d)), to: toISODate(endOfMonth(d)) };
};

export const addDaysISO = (iso: string, days: number): string => toISODate(addDays(parseISO(iso), days));

export const addWeeksISO = (iso: string, weeks: number): string =>
  toISODate(addWeeks(parseISO(iso), weeks));

export const addMonthsISO = (iso: string, months: number): string =>
  toISODate(addMonths(parseISO(iso), months));

export const diffDaysISO = (fromISO: string, toISO: string): number =>
  differenceInCalendarDays(parseISO(toISO), parseISO(fromISO));
