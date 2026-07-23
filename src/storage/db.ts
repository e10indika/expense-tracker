import Dexie, { type Table } from 'dexie';
import { DB_NAME } from '@/constants/app';
import type { Expense } from '@/models/expense';
import type { Category } from '@/models/category';
import type { PaymentMethod } from '@/models/paymentMethod';
import type { AppSettings } from '@/models/settings';
import { seedDatabase } from './seed';

export class AppDatabase extends Dexie {
  declare expenses: Table<Expense, string>;
  declare categories: Table<Category, string>;
  declare paymentMethods: Table<PaymentMethod, string>;
  declare settings: Table<AppSettings, string>;

  constructor() {
    super(DB_NAME);
    this.version(1).stores({
      expenses:
        '&id, date, categoryId, paymentMethodId, amount, createdAt, [date+categoryId], [date+paymentMethodId]',
      categories: '&id, &nameLower, sortOrder, createdAt',
      paymentMethods: '&id, &nameLower, sortOrder, createdAt',
      settings: '&id',
    });
    this.on('populate', () => seedDatabase(this));
  }
}

export const db = new AppDatabase();
