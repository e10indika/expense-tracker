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
import type { BackupData } from '@/models/backup';
import { createHttpRepositories } from './http/HttpRepositories';
import { apiUrl } from './http/client';

export interface Repositories {
  expenses: ExpenseRepository;
  categories: CategoryRepository;
  paymentMethods: PaymentMethodRepository;
  settings: SettingsRepository;
  analytics: AnalyticsRepository;
  backup: {
    export(): Promise<BackupData>;
    restore(data: BackupData): Promise<void>;
  };
}

export function createDexieRepositories(database: AppDatabase): Repositories {
  return {
    expenses: new DexieExpenseRepository(database),
    categories: new DexieCategoryRepository(database),
    paymentMethods: new DexiePaymentMethodRepository(database),
    settings: new DexieSettingsRepository(database),
    analytics: new DexieAnalyticsRepository(database),
    backup: {
      export: async () => {
        // Initialize missing preferences before opening the read-only snapshot.
        const settings = new DexieSettingsRepository(database);
        await settings.get();
        return database.transaction('r', database.tables, async () => ({
          version: 1,
          exportedAt: new Date().toISOString(),
          expenses: await database.expenses.toArray(),
          categories: await database.categories.toArray(),
          paymentMethods: await database.paymentMethods.toArray(),
          settings: await settings.get(),
        }));
      },
      restore: (data) =>
        database.transaction('rw', database.tables, async () => {
          await Promise.all(database.tables.map((table) => table.clear()));
          await database.categories.bulkPut(data.categories);
          await database.paymentMethods.bulkPut(data.paymentMethods);
          await database.expenses.bulkPut(data.expenses);
          await database.settings.put(data.settings);
        }),
    },
  };
}

export const repositories: Repositories = apiUrl
  ? createHttpRepositories()
  : createDexieRepositories(db);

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
