import type { Repositories } from '..';
import type { CrudRepository } from '../types';
import type { BaseEntity } from '@/models/common';
import type { Category, CreateCategory, UpdateCategory } from '@/models/category';
import type {
  PaymentMethod,
  CreatePaymentMethod,
  UpdatePaymentMethod,
} from '@/models/paymentMethod';
import type { Expense, CreateExpense, UpdateExpense } from '@/models/expense';
import type { AppSettings } from '@/models/settings';
import type { ExpenseRepository } from '../ExpenseRepository';
import { AnalyticsService } from '../AnalyticsService';
import { ExpenseQueryService } from '../ExpenseQueryService';
import { apiRequest } from './client';

class HttpCrud<T extends BaseEntity, Create, Update> implements CrudRepository<T, Create, Update> {
  private path: string;
  private pending?: Promise<T[]>;
  private versions = new Map<string, number>();
  constructor(path: string) {
    this.path = path;
  }
  getAll(): Promise<T[]> {
    // Coalesce concurrent chart reads without persisting records in the browser.
    if (!this.pending)
      this.pending = apiRequest<T[]>(this.path)
        .then((rows) => {
          for (const row of rows) this.versions.set(row.id, row.updatedAt);
          return rows;
        })
        .finally(() => {
          this.pending = undefined;
        });
    return this.pending;
  }
  async getById(id: string): Promise<T | undefined> {
    const row = await apiRequest<T | null>(`${this.path}/${encodeURIComponent(id)}`);
    if (row) this.versions.set(id, row.updatedAt);
    return row ?? undefined;
  }
  create(input: Create): Promise<T> {
    return apiRequest(this.path, 'POST', input);
  }
  async update(id: string, input: Update): Promise<T> {
    // JSON omits undefined; explicit null clears an optional field in a PATCH.
    const patch = Object.fromEntries(
      Object.entries(input as Record<string, unknown>).map(([key, value]) => [
        key,
        value === undefined ? null : value,
      ]),
    );
    const row = await apiRequest<T>(
      `${this.path}/${encodeURIComponent(id)}`,
      'PATCH',
      patch,
      this.versions.get(id),
    );
    this.versions.set(id, row.updatedAt);
    return row;
  }
  async delete(id: string): Promise<void> {
    await apiRequest(`${this.path}/${encodeURIComponent(id)}`, 'DELETE');
  }
  async clear(): Promise<void> {
    await apiRequest(this.path, 'DELETE');
  }
  async count() {
    return (await this.getAll()).length;
  }
  async bulkCreate(inputs: Create[]): Promise<T[]> {
    const rows: T[] = [];
    // A failed chunk stops the import; confirmed earlier chunks remain saved.
    for (let i = 0; i < inputs.length; i += 500)
      rows.push(...(await apiRequest<T[]>(this.path, 'POST', inputs.slice(i, i + 500))));
    return rows;
  }
}

class HttpNamed<
  T extends BaseEntity & { nameLower: string; sortOrder: number },
  Create,
  Update,
> extends HttpCrud<T, Create, Update> {
  override async getAll() {
    return (await super.getAll()).sort((a, b) => a.sortOrder - b.sortOrder);
  }
  async existsByName(name: string, exceptId?: string) {
    return (await this.getAll()).some(
      (r) => r.nameLower === name.trim().toLowerCase() && r.id !== exceptId,
    );
  }
  async search(term: string) {
    return (await this.getAll()).filter((r) => r.nameLower.includes(term.trim().toLowerCase()));
  }
}

export function createHttpRepositories(): Repositories {
  let settingsVersion: number | undefined;
  const rememberSettings = (s: AppSettings) => {
    settingsVersion = s.updatedAt;
    return s;
  };
  const categories = new HttpNamed<Category, CreateCategory, UpdateCategory>('categories');
  const paymentMethods = new HttpNamed<PaymentMethod, CreatePaymentMethod, UpdatePaymentMethod>(
    'payment-methods',
  );
  const crud = new HttpCrud<Expense, CreateExpense, UpdateExpense>('expenses');
  const query = new ExpenseQueryService({
    expenses: () => crud.getAll(),
    categories: () => categories.getAll(),
    paymentMethods: () => paymentMethods.getAll(),
  });
  const expenses: ExpenseRepository = {
    getAll: () => crud.getAll(),
    getById: (id) => crud.getById(id),
    create: (input) => crud.create(input),
    update: (id, input) => crud.update(id, input),
    delete: (id) => crud.delete(id),
    bulkCreate: (inputs) => crud.bulkCreate(inputs),
    count: () => crud.count(),
    clear: () => crud.clear(),
    query: (q) => query.query(q),
    getByDateRange: async (from, to) =>
      (await crud.getAll()).filter((e) => e.date >= from && e.date <= to),
    countByCategory: async (id) => (await crud.getAll()).filter((e) => e.categoryId === id).length,
    countByPaymentMethod: async (id) =>
      (await crud.getAll()).filter((e) => e.paymentMethodId === id).length,
    suggestValues: async () => {
      const rows = await crud.getAll();
      const unique = (values: (string | undefined)[]) =>
        [...new Set(values.map((v) => v?.trim()).filter((v): v is string => !!v))].sort((a, b) =>
          a.localeCompare(b),
        );
      return { items: unique(rows.map((e) => e.item)), stores: unique(rows.map((e) => e.store)) };
    },
  };
  return {
    categories,
    paymentMethods,
    expenses,
    settings: {
      get: async () => rememberSettings(await apiRequest('settings')),
      update: async (patch) =>
        rememberSettings(await apiRequest('settings', 'PATCH', patch, settingsVersion)),
      reset: async () =>
        rememberSettings(await apiRequest('settings', 'DELETE', undefined, settingsVersion)),
    },
    analytics: new AnalyticsService(() => expenses.getAll()),
    backup: {
      export: () => apiRequest('snapshot'),
      restore: async (data) => {
        await apiRequest('snapshot', 'PUT', data);
      },
    },
  };
}
