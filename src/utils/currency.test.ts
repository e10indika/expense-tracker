import { describe, it, expect } from 'vitest';
import { formatCurrency } from './currency';

describe('formatCurrency', () => {
  it('formats USD with two decimals', () => {
    const result = formatCurrency(5.5, { currency: 'USD', decimals: 2 });
    expect(result).toContain('5.50');
    expect(result).toContain('$');
  });

  it('formats JPY with zero decimals', () => {
    const result = formatCurrency(1000, { currency: 'JPY', decimals: 0 });
    expect(result).toContain('1,000');
    expect(result).not.toContain('.00');
  });

  it('falls back gracefully on an invalid currency code', () => {
    // A 2-letter code is not a valid ISO 4217 currency and makes Intl throw.
    expect(formatCurrency(5, { currency: 'US', decimals: 2 })).toBe('US 5.00');
  });
});
