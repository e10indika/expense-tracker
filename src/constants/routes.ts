export const ROUTES = {
  dashboard: '/',
  expenses: '/expenses',
  categories: '/categories',
  paymentMethods: '/payment-methods',
  analytics: '/analytics',
  grid: '/grid',
  settings: '/settings',
} as const;

export type RouteKey = keyof typeof ROUTES;
export type RoutePath = (typeof ROUTES)[RouteKey];
