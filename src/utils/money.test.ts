import { describe, it, expect } from 'vitest';
import { roundMoney, sumMoney } from './money';

describe('roundMoney', () => {
  it('rounds to 2 decimals by default', () => {
    expect(roundMoney(2.345)).toBe(2.35);
    expect(roundMoney(1.005)).toBe(1.01);
  });

  it('corrects floating-point representation error', () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
  });

  it('rounds half away from zero for negatives', () => {
    expect(roundMoney(-2.345)).toBe(-2.35);
  });

  it('honors custom precision', () => {
    expect(roundMoney(1.2345, 3)).toBe(1.235);
    expect(roundMoney(1.5, 0)).toBe(2);
  });

  it('returns 0 for non-finite input and never returns -0', () => {
    expect(roundMoney(Number.NaN)).toBe(0);
    expect(Object.is(roundMoney(-0.001, 2), 0)).toBe(true);
  });
});

describe('sumMoney', () => {
  it('sums without floating-point drift', () => {
    expect(sumMoney([0.1, 0.2, 0.3])).toBe(0.6);
    expect(sumMoney([1.1, 2.2, 3.3])).toBe(6.6);
  });

  it('returns 0 for an empty list', () => {
    expect(sumMoney([])).toBe(0);
  });
});
