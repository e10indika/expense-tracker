export const queryKeys = {
  dashboard: {
    all: ['dashboard'] as const,
    summary: ['dashboard', 'summary'] as const,
    stats: (includeSkipped?: boolean) => ['dashboard', 'stats', includeSkipped ?? false] as const,
  },
  analytics: {
    all: ['analytics'] as const,
    totals: (filter?: unknown) => ['analytics', 'totals', filter ?? null] as const,
    byCategory: (filter?: unknown) => ['analytics', 'byCategory', filter ?? null] as const,
    byPaymentMethod: (filter?: unknown) =>
      ['analytics', 'byPaymentMethod', filter ?? null] as const,
    byItem: (filter?: unknown, limit?: unknown) =>
      ['analytics', 'byItem', filter ?? null, limit ?? null] as const,
    expenses: (filter?: unknown) => ['analytics', 'expenses', filter ?? null] as const,
    byTime: (filter?: unknown, granularity?: unknown) =>
      ['analytics', 'byTime', filter ?? null, granularity ?? null] as const,
  },
  expenses: {
    all: ['expenses'] as const,
    list: (params?: unknown) => ['expenses', 'list', params ?? null] as const,
    detail: (id: string) => ['expenses', 'detail', id] as const,
    suggestions: ['expenses', 'suggestions'] as const,
    range: (from: string, to: string) => ['expenses', 'range', from, to] as const,
  },
  categories: {
    all: ['categories'] as const,
  },
  paymentMethods: {
    all: ['paymentMethods'] as const,
  },
  settings: {
    all: ['settings'] as const,
  },
} as const;
