import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  endOfMonth,
  endOfYear,
  format,
  parseISO,
  startOfDay,
  startOfISOWeek,
  startOfMonth,
  startOfYear,
} from 'date-fns';
import { roundMoney, sumMoney } from './money';
import { formatDisplayDate, toISODate } from './date';
import type { TimeBucket, TimeGranularity } from '@/repositories/AnalyticsRepository';

// Hard cap on gap-filled buckets so a pathological range can't build a huge series.
const MAX_BUCKETS: Record<TimeGranularity, number> = {
  day: 400,
  week: 220,
  month: 120,
  year: 60,
};

export interface DatedRow {
  date: string;
}

export const periodStartOf = (date: Date, granularity: TimeGranularity): Date => {
  switch (granularity) {
    case 'day':
      return startOfDay(date);
    case 'week':
      return startOfISOWeek(date);
    case 'month':
      return startOfMonth(date);
    case 'year':
      return startOfYear(date);
  }
};

export const nextPeriod = (date: Date, granularity: TimeGranularity): Date => {
  switch (granularity) {
    case 'day':
      return addDays(date, 1);
    case 'week':
      return addWeeks(date, 1);
    case 'month':
      return addMonths(date, 1);
    case 'year':
      return addYears(date, 1);
  }
};

export const bucketKeyOf = (date: Date, granularity: TimeGranularity): string => {
  switch (granularity) {
    case 'day':
      return format(date, 'yyyy-MM-dd');
    case 'week':
      return format(startOfISOWeek(date), 'yyyy-MM-dd');
    case 'month':
      return format(date, 'yyyy-MM');
    case 'year':
      return format(date, 'yyyy');
  }
};

export const bucketKeyOfISO = (iso: string, granularity: TimeGranularity): string =>
  bucketKeyOf(parseISO(iso), granularity);

// Inverse of bucketKeyOf: the calendar range a bucket key covers.
export const periodRangeOf = (
  key: string,
  granularity: TimeGranularity,
): { from: string; to: string } => {
  switch (granularity) {
    case 'day':
      return { from: key, to: key };
    case 'week': {
      const start = parseISO(key);
      return { from: key, to: toISODate(addDays(start, 6)) };
    }
    case 'month': {
      const start = parseISO(`${key}-01`);
      return { from: toISODate(start), to: toISODate(endOfMonth(start)) };
    }
    case 'year': {
      const start = parseISO(`${key}-01-01`);
      return { from: toISODate(start), to: toISODate(endOfYear(start)) };
    }
  }
};

export const bucketLabel = (key: string, granularity: TimeGranularity): string => {
  switch (granularity) {
    case 'day':
    case 'week':
      return formatDisplayDate(key, 'MMM d');
    case 'month':
      return formatDisplayDate(`${key}-01`, 'MMM yyyy');
    case 'year':
      return key;
  }
};

export const bucketKeys = (from: string, to: string, granularity: TimeGranularity): string[] => {
  const cap = MAX_BUCKETS[granularity];
  const endStart = periodStartOf(parseISO(to), granularity);
  let cursor = periodStartOf(parseISO(from), granularity);
  const keys: string[] = [];
  while (cursor.getTime() <= endStart.getTime()) {
    keys.push(bucketKeyOf(cursor, granularity));
    if (keys.length > cap) keys.shift();
    cursor = nextPeriod(cursor, granularity);
  }
  return keys;
};

// Groups rows into gap-filled time buckets. `valueOf` picks the summed metric so
// the same bucketing serves money totals and quantities.
export const bucketize = <T extends DatedRow>(
  rows: T[],
  granularity: TimeGranularity,
  from: string,
  to: string,
  valueOf: (row: T) => number,
  precision = 2,
): TimeBucket[] => {
  const values = new Map<string, number[]>();
  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = bucketKeyOfISO(row.date, granularity);
    const list = values.get(key);
    if (list) list.push(valueOf(row));
    else values.set(key, [valueOf(row)]);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return bucketKeys(from, to, granularity).map((key) => ({
    key,
    total: sumMoney(values.get(key) ?? [], precision),
    count: counts.get(key) ?? 0,
  }));
};

// Running total across a bucketed series. Accumulates through sumMoney so the
// last bucket equals the plain sum of the range, with no float drift.
export const cumulate = (buckets: TimeBucket[], precision = 2): TimeBucket[] => {
  let total = 0;
  let count = 0;
  return buckets.map((bucket) => {
    total = sumMoney([total, bucket.total], precision);
    count += bucket.count;
    return { key: bucket.key, total, count };
  });
};

// Calculates the average at the end of each day in a gap-filled daily series:
// cumulative spend since the range start / inclusive number of elapsed days.
export const runningDailyAverage = (
  dailyBuckets: TimeBucket[],
  precision = 2,
): TimeBucket[] => {
  let cumulativeTotal = 0;
  let cumulativeCount = 0;
  return dailyBuckets.map((bucket, index) => {
    cumulativeTotal = sumMoney([cumulativeTotal, bucket.total], precision);
    cumulativeCount += bucket.count;
    return {
      key: bucket.key,
      total: roundMoney(cumulativeTotal / (index + 1), precision),
      count: cumulativeCount,
    };
  });
};

// Picks a granularity that keeps a series readable for the span it covers.
export const granularityForSpan = (from: string, to: string): TimeGranularity => {
  const days = Math.abs(
    Math.round((parseISO(to).getTime() - parseISO(from).getTime()) / 86_400_000),
  );
  if (days <= 62) return 'day';
  if (days <= 400) return 'week';
  if (days <= 1500) return 'month';
  return 'year';
};
