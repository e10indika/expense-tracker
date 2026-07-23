import { AppDatabase, db } from './db';
import type { Category } from '@/models/category';
import type { PaymentMethod } from '@/models/paymentMethod';
import type { AppSettings } from '@/models/settings';
import { DEFAULT_SETTINGS } from '@/models/settings';
import { DEFAULT_CATEGORIES, DEFAULT_PAYMENT_METHODS } from '@/constants/defaults';
import { SETTINGS_ID } from '@/constants/app';
import { newId } from '@/utils/id';

const buildDefaultCategories = (now: number): Category[] =>
  DEFAULT_CATEGORIES.map((c, index) => ({
    id: newId(),
    name: c.name,
    nameLower: c.name.toLowerCase(),
    color: c.color,
    icon: c.icon,
    isDefault: true,
    sortOrder: index,
    createdAt: now,
    updatedAt: now,
  }));

const buildDefaultPaymentMethods = (now: number): PaymentMethod[] =>
  DEFAULT_PAYMENT_METHODS.map((p, index) => ({
    id: newId(),
    name: p.name,
    nameLower: p.name.toLowerCase(),
    icon: p.icon,
    isDefault: true,
    sortOrder: index,
    createdAt: now,
    updatedAt: now,
  }));

export async function seedDatabase(database: AppDatabase): Promise<void> {
  const now = Date.now();
  const settings: AppSettings = { ...DEFAULT_SETTINGS, updatedAt: now };
  await database.transaction(
    'rw',
    database.categories,
    database.paymentMethods,
    database.settings,
    async () => {
      await database.categories.bulkAdd(buildDefaultCategories(now));
      await database.paymentMethods.bulkAdd(buildDefaultPaymentMethods(now));
      await database.settings.put(settings);
    },
  );
}

// Idempotent startup guard: safe to call even after the `populate` hook ran.
export async function ensureSeeded(database: AppDatabase = db): Promise<void> {
  await database.transaction(
    'rw',
    database.categories,
    database.paymentMethods,
    database.settings,
    async () => {
      const now = Date.now();
      const categoryCount = await database.categories.count();
      if (categoryCount === 0) {
        await database.categories.bulkAdd(buildDefaultCategories(now));
      }
      const paymentMethodCount = await database.paymentMethods.count();
      if (paymentMethodCount === 0) {
        await database.paymentMethods.bulkAdd(buildDefaultPaymentMethods(now));
      }
      const settings = await database.settings.get(SETTINGS_ID);
      if (!settings) {
        await database.settings.put({ ...DEFAULT_SETTINGS, updatedAt: now });
      }
    },
  );
}
