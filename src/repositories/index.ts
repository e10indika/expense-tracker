import { db, type AppDatabase } from '@/storage/db';
import type { ExpenseRepository } from './ExpenseRepository';
import type { CategoryRepository } from './CategoryRepository';
import type { PaymentMethodRepository } from './PaymentMethodRepository';
import type { SettingsRepository } from './SettingsRepository';
import type { AnalyticsRepository } from './AnalyticsRepository';
import { DexieExpenseRepository } from './dexie/DexieExpenseRepository';
import { DexieCategoryRepository } from './dexie/DexieCategoryRepository';
import { DexiePaymentMethodRepository } from './dexie/DexiePaymentMethodRepository';
import { DexieSettingsRepository } from './dexie/DexieSettingsRepository';
import { DexieAnalyticsRepository } from './dexie/DexieAnalyticsRepository';

export interface Repositories {
  expenses: ExpenseRepository;
  categories: CategoryRepository;
  paymentMethods: PaymentMethodRepository;
  settings: SettingsRepository;
  analytics: AnalyticsRepository;
}

export function createDexieRepositories(database: AppDatabase): Repositories {
  return {
    expenses: new DexieExpenseRepository(database),
    categories: new DexieCategoryRepository(database),
    paymentMethods: new DexiePaymentMethodRepository(database),
    settings: new DexieSettingsRepository(database),
    analytics: new DexieAnalyticsRepository(database),
  };
}

export const repositories: Repositories = createDexieRepositories(db);

export type { CrudRepository } from './types';
export type {
  ExpenseRepository,
  ExpenseFilter,
  AnalysisFilter,
  ExpenseSort,
  ExpenseSortField,
  ExpenseQuery,
  ExpenseQueryResult,
} from './ExpenseRepository';
export type { CategoryRepository } from './CategoryRepository';
export type { PaymentMethodRepository } from './PaymentMethodRepository';
export type { SettingsRepository } from './SettingsRepository';
export type {
  AnalyticsRepository,
  AnalyticsFilter,
  Totals,
  CategoryTotal,
  PaymentMethodTotal,
  ItemTotal,
  TimeBucket,
  TimeGranularity,
  DashboardStats,
} from './AnalyticsRepository';
