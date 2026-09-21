import { describe, expect, it } from 'vitest';
import { runningDailyAverage } from './timeBuckets';

describe('runningDailyAverage', () => {
  it('divides cumulative spend by the inclusive number of days elapsed', () => {
    const result = runningDailyAverage([
      { key: '2026-09-18', total: 20, count: 1 },
      { key: '2026-09-19', total: 0, count: 0 },
      { key: '2026-09-20', total: 40, count: 2 },
    ]);

    expect(result).toEqual([
      { key: '2026-09-18', total: 20, count: 1 },
      { key: '2026-09-19', total: 10, count: 1 },
      { key: '2026-09-20', total: 20, count: 3 },
    ]);
  });

  it('rounds each calculated average as money', () => {
    const result = runningDailyAverage([
      { key: '2026-09-18', total: 10, count: 1 },
      { key: '2026-09-19', total: 0, count: 0 },
      { key: '2026-09-20', total: 0, count: 0 },
    ]);

    expect(result[2].total).toBe(3.33);
  });
});
