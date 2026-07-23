import { db } from '@/storage/db';
import { ensureSeeded } from '@/storage/seed';

// Removes every expense but leaves categories, payment methods and settings
// untouched.
export async function clearAllExpenses(): Promise<void> {
  await db.expenses.clear();
}

// Wipes all data and reseeds the default categories, payment methods and
// settings — a factory reset.
export async function resetApplication(): Promise<void> {
  await db.transaction(
    'rw',
    db.expenses,
    db.categories,
    db.paymentMethods,
    db.settings,
    async () => {
      await db.expenses.clear();
      await db.categories.clear();
      await db.paymentMethods.clear();
      await db.settings.clear();
    },
  );
  await ensureSeeded(db);
}
