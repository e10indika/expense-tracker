import { describe, it, expect } from 'vitest';
import { expenseInputSchema } from './expense';
import { categoryInputSchema } from './category';
import { settingsInputSchema } from './settings';

describe('expenseInputSchema', () => {
  const valid = {
    item: 'Coffee',
    categoryId: 'cat-1',
    amount: 5.5,
    date: '2026-01-01',
    paymentMethodId: 'pay-1',
  };

  it('accepts a valid expense', () => {
    expect(expenseInputSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects a non-positive amount', () => {
    expect(expenseInputSchema.safeParse({ ...valid, amount: -5 }).success).toBe(false);
    expect(expenseInputSchema.safeParse({ ...valid, amount: 0 }).success).toBe(false);
  });

  it('rejects a malformed date', () => {
    expect(expenseInputSchema.safeParse({ ...valid, date: '2026/01/01' }).success).toBe(false);
  });

  it('rejects an empty item', () => {
    expect(expenseInputSchema.safeParse({ ...valid, item: '' }).success).toBe(false);
  });
});

describe('categoryInputSchema', () => {
  it('accepts a valid category', () => {
    expect(
      categoryInputSchema.safeParse({ name: 'Food', color: '#FF0000', icon: 'restaurant' }).success,
    ).toBe(true);
  });

  it('rejects a non-hex color', () => {
    expect(
      categoryInputSchema.safeParse({ name: 'Food', color: 'red', icon: 'restaurant' }).success,
    ).toBe(false);
    expect(
      categoryInputSchema.safeParse({ name: 'Food', color: '#FFF', icon: 'restaurant' }).success,
    ).toBe(false);
  });

  it('rejects an empty name', () => {
    expect(
      categoryInputSchema.safeParse({ name: '', color: '#FF0000', icon: 'restaurant' }).success,
    ).toBe(false);
  });
});

describe('settingsInputSchema', () => {
  const valid = {
    themeMode: 'dark',
    currency: 'USD',
    decimalPrecision: 2,
    defaultCategoryId: null,
    defaultPaymentMethodId: null,
    dateFormat: 'yyyy-MM-dd',
    includeExcludedInAnalysis: false,
  };

  it('accepts valid settings', () => {
    expect(settingsInputSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects an out-of-range decimal precision', () => {
    expect(settingsInputSchema.safeParse({ ...valid, decimalPrecision: 4 }).success).toBe(false);
  });

  it('rejects an unknown theme mode', () => {
    expect(settingsInputSchema.safeParse({ ...valid, themeMode: 'blue' }).success).toBe(false);
  });
});
