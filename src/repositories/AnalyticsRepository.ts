import type { ID } from '@/models/common';
import type { Expense } from '@/models/expense';

export interface AnalyticsFilter {
  from?: string;
  to?: string;
  categoryIds?: ID[];
  paymentMethodIds?: ID[];
  stores?: string[];
}

export interface Totals {
  total: number;
  count: number;
}

export interface CategoryTotal {
  categoryId: ID;
  total: number;
  count: number;
}

export interface PaymentMethodTotal {
  paymentMethodId: ID;
  total: number;
  count: number;
}

export interface ItemTotal {
  item: string;
  total: number;
  count: number;
}

export interface TimeBucket {
  key: string;
  total: number;
  count: number;
}

export type TimeGranularity = 'day' | 'week' | 'month' | 'year';

export interface DashboardStats {
  today: Totals;
  week: Totals;
  month: Totals;
  year: Totals;
  averageDailyThisMonth: number;
  largestExpense: Expense | null;
  mostExpensiveCategory: CategoryTotal | null;
  mostUsedPaymentMethod: PaymentMethodTotal | null;
  topCategories: CategoryTotal[];
  recent: Expense[];
  last30DaysDaily: TimeBucket[];
}

export interface AnalyticsRepository {
  getDashboardStats(): Promise<DashboardStats>;
  totals(filter: AnalyticsFilter): Promise<Totals>;
  byCategory(filter: AnalyticsFilter): Promise<CategoryTotal[]>;
  byPaymentMethod(filter: AnalyticsFilter): Promise<PaymentMethodTotal[]>;
  byItem(filter: AnalyticsFilter, limit?: number): Promise<ItemTotal[]>;
  byTime(filter: AnalyticsFilter, granularity: TimeGranularity): Promise<TimeBucket[]>;
  listExpenses(filter: AnalyticsFilter): Promise<Expense[]>;
}
