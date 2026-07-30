export const ROUTES = {
  dashboard: '/',
  expenses: '/expenses',
  analytics: '/analytics',
  grid: '/grid',
  settings: '/settings',
  categories: '/settings/categories',
  paymentMethods: '/settings/payment-methods',
  legacyCategories: '/categories',
  legacyPaymentMethods: '/payment-methods',
} as const;

export type RouteKey = keyof typeof ROUTES;
export type RoutePath = (typeof ROUTES)[RouteKey];
