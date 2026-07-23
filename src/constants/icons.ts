export const CATEGORY_ICON_KEYS = [
  'restaurant',
  'grocery',
  'bolt',
  'home',
  'receipt',
  'car',
  'flight',
  'shopping-bag',
  'movie',
  'health',
  'school',
  'trending-up',
  'savings',
  'subscriptions',
  'category',
] as const;

export const PAYMENT_ICON_KEYS = [
  'cash',
  'credit-card',
  'debit-card',
  'apple',
  'google',
  'bank',
  'paypal',
  'crypto',
  'wallet',
] as const;

export type CategoryIconKey = (typeof CATEGORY_ICON_KEYS)[number];
export type PaymentIconKey = (typeof PAYMENT_ICON_KEYS)[number];
