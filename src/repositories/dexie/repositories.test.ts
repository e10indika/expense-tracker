import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Dexie from 'dexie';
import { AppDatabase } from '@/storage/db';
import { DB_NAME } from '@/constants/app';
import { createDexieRepositories } from '@/repositories';
import type { Repositories } from '@/repositories';
import { DuplicateError } from '@/utils/errors';

let database: AppDatabase;
let repos: Repositories;

beforeEach(async () => {
  await Dexie.delete(DB_NAME);
  database = new AppDatabase();
  await database.open();
  // Start each test from an empty database for deterministic assertions.
  await Promise.all([
    database.expenses.clear(),
    database.categories.clear(),
    database.paymentMethods.clear(),
    database.settings.clear(),
  ]);
  repos = createDexieRepositories(database);
});

afterEach(async () => {
  database.close();
  await Dexie.delete(DB_NAME);
});

describe('DexieCategoryRepository', () => {
  it('creates a category with derived fields', async () => {
    const c = await repos.categories.create({ name: 'Food', color: '#FF0000', icon: 'restaurant' });
    expect(c.id).toBeTruthy();
    expect(c.nameLower).toBe('food');
    expect(c.isDefault).toBe(false);
    expect(typeof c.sortOrder).toBe('number');
    expect(c.createdAt).toBeGreaterThan(0);
  });

  it('prevents case-insensitive duplicate names', async () => {
    await repos.categories.create({ name: 'Food', color: '#FF0000', icon: 'restaurant' });
    await expect(
      repos.categories.create({ name: 'food', color: '#00FF00', icon: 'grocery' }),
    ).rejects.toBeInstanceOf(DuplicateError);
  });

  it('existsByName is case-insensitive and respects exceptId', async () => {
    const c = await repos.categories.create({ name: 'Travel', color: '#0000FF', icon: 'flight' });
    expect(await repos.categories.existsByName('travel')).toBe(true);
    expect(await repos.categories.existsByName('travel', c.id)).toBe(false);
    expect(await repos.categories.existsByName('Nope')).toBe(false);
  });

  it('searches by name substring', async () => {
    await repos.categories.create({ name: 'Groceries', color: '#111111', icon: 'grocery' });
    await repos.categories.create({ name: 'Gadgets', color: '#222222', icon: 'category' });
    const results = await repos.categories.search('gro');
    const names = results.map((c) => c.name);
    expect(names).toContain('Groceries');
    expect(names).not.toContain('Gadgets');
  });

  it('deletes a category', async () => {
    const c = await repos.categories.create({ name: 'Temp', color: '#333333', icon: 'category' });
    await repos.categories.delete(c.id);
    expect(await repos.categories.getById(c.id)).toBeUndefined();
  });
});

describe('DexiePaymentMethodRepository', () => {
  it('creates and prevents duplicates', async () => {
    const p = await repos.paymentMethods.create({ name: 'Cash', icon: 'cash' });
    expect(p.nameLower).toBe('cash');
    await expect(
      repos.paymentMethods.create({ name: 'CASH', icon: 'wallet' }),
    ).rejects.toBeInstanceOf(DuplicateError);
  });
});

describe('DexieExpenseRepository', () => {
  let catFood: string;
  let catTravel: string;
  let payCash: string;

  beforeEach(async () => {
    const food = await repos.categories.create({ name: 'Food', color: '#FF0000', icon: 'restaurant' });
    const travel = await repos.categories.create({ name: 'Travel', color: '#0000FF', icon: 'flight' });
    const cash = await repos.paymentMethods.create({ name: 'Cash', icon: 'cash' });
    catFood = food.id;
    catTravel = travel.id;
    payCash = cash.id;
    await repos.expenses.bulkCreate([
      { item: 'Coffee', categoryId: catFood, amount: 5, date: '2026-01-10', paymentMethodId: payCash },
      { item: 'Lunch', categoryId: catFood, amount: 20, date: '2026-01-20', paymentMethodId: payCash },
      { item: 'Flight', categoryId: catTravel, amount: 300, date: '2026-02-15', paymentMethodId: payCash },
    ]);
  });

  it('queries all expenses', async () => {
    const r = await repos.expenses.query({});
    expect(r.total).toBe(3);
    expect(r.items).toHaveLength(3);
  });

  it('filters by date range', async () => {
    const r = await repos.expenses.query({ filter: { dateFrom: '2026-01-01', dateTo: '2026-01-31' } });
    expect(r.total).toBe(2);
  });

  it('filters by category', async () => {
    const r = await repos.expenses.query({ filter: { categoryIds: [catTravel] } });
    expect(r.total).toBe(1);
    expect(r.items[0].item).toBe('Flight');
  });

  it('filters by amount range', async () => {
    const r = await repos.expenses.query({ filter: { minAmount: 100 } });
    expect(r.total).toBe(1);
  });

  it('searches across item, category name, and payment name', async () => {
    expect((await repos.expenses.query({ filter: { search: 'coffee' } })).total).toBe(1);
    expect((await repos.expenses.query({ filter: { search: 'travel' } })).total).toBe(1);
    expect((await repos.expenses.query({ filter: { search: 'cash' } })).total).toBe(3);
  });

  it('sorts by amount', async () => {
    const asc = await repos.expenses.query({ sort: { field: 'amount', direction: 'asc' } });
    expect(asc.items.map((e) => e.amount)).toEqual([5, 20, 300]);
    const desc = await repos.expenses.query({ sort: { field: 'amount', direction: 'desc' } });
    expect(desc.items.map((e) => e.amount)).toEqual([300, 20, 5]);
  });

  it('sorts by category name', async () => {
    const r = await repos.expenses.query({ sort: { field: 'category', direction: 'asc' } });
    // Food < Travel, so the Travel expense (Flight) sorts last.
    expect(r.items[r.items.length - 1].item).toBe('Flight');
  });

  it('paginates with the correct total', async () => {
    const p1 = await repos.expenses.query({
      sort: { field: 'amount', direction: 'asc' },
      offset: 0,
      limit: 2,
    });
    expect(p1.items).toHaveLength(2);
    expect(p1.total).toBe(3);
    const p2 = await repos.expenses.query({
      sort: { field: 'amount', direction: 'asc' },
      offset: 2,
      limit: 2,
    });
    expect(p2.items).toHaveLength(1);
  });

  it('counts expenses by category', async () => {
    expect(await repos.expenses.countByCategory(catFood)).toBe(2);
    expect(await repos.expenses.countByCategory(catTravel)).toBe(1);
  });
});

describe('DexieSettingsRepository', () => {
  it('returns defaults when empty', async () => {
    const s = await repos.settings.get();
    expect(s.currency).toBe('USD');
    expect(s.decimalPrecision).toBe(2);
    expect(s.themeMode).toBe('system');
  });

  it('updates and persists changes', async () => {
    await repos.settings.update({ currency: 'EUR', decimalPrecision: 0 });
    const s = await repos.settings.get();
    expect(s.currency).toBe('EUR');
    expect(s.decimalPrecision).toBe(0);
  });

  it('resets to defaults', async () => {
    await repos.settings.update({ currency: 'EUR' });
    await repos.settings.reset();
    expect((await repos.settings.get()).currency).toBe('USD');
  });
});

describe('DexieAnalyticsRepository', () => {
  let catFood: string;
  let catTravel: string;
  let payCash: string;

  beforeEach(async () => {
    const food = await repos.categories.create({ name: 'Food', color: '#FF0000', icon: 'restaurant' });
    const travel = await repos.categories.create({ name: 'Travel', color: '#0000FF', icon: 'flight' });
    const cash = await repos.paymentMethods.create({ name: 'Cash', icon: 'cash' });
    catFood = food.id;
    catTravel = travel.id;
    payCash = cash.id;
    await repos.expenses.bulkCreate([
      { item: 'Coffee', categoryId: catFood, amount: 5, date: '2026-01-10', paymentMethodId: payCash },
      { item: 'Lunch', categoryId: catFood, amount: 20, date: '2026-01-20', paymentMethodId: payCash },
      { item: 'Flight', categoryId: catTravel, amount: 300, date: '2026-02-15', paymentMethodId: payCash },
    ]);
  });

  it('computes totals over a range', async () => {
    const t = await repos.analytics.totals({ from: '2026-01-01', to: '2026-12-31' });
    expect(t.count).toBe(3);
    expect(t.total).toBe(325);
  });

  it('groups by category, sorted descending', async () => {
    const byCat = await repos.analytics.byCategory({});
    expect(byCat[0].categoryId).toBe(catTravel);
    expect(byCat[0].total).toBe(300);
    expect(byCat.find((c) => c.categoryId === catFood)?.total).toBe(25);
  });

  it('buckets by month', async () => {
    const byMonth = await repos.analytics.byTime({}, 'month');
    expect(byMonth.find((b) => b.key === '2026-01')?.total).toBe(25);
    expect(byMonth.find((b) => b.key === '2026-02')?.total).toBe(300);
  });
});

// Export and restore must use the injected backend and commit all tables together.
describe('BackupRepository', () => {
  it('exports defaults even when preferences have not been initialized', async () => {
    const data = await repos.backup.export();
    expect(data.version).toBe(1);
    expect(data.settings.currency).toBe('USD');
    expect(data.expenses).toEqual([]);
  });

  it('restores IDs and rolls back a failed replacement', async () => {
    const category = await repos.categories.create({ name: 'Original', color: '#123456', icon: 'category' });
    const payment = await repos.paymentMethods.create({ name: 'Cash', icon: 'cash' });
    const expense = await repos.expenses.create({ item: 'Record', amount: 3, date: '2026-12-24', categoryId: category.id, paymentMethodId: payment.id });
    const backup = await repos.backup.export();
    await repos.expenses.clear();
    await repos.backup.restore(backup);
    expect(await repos.expenses.getAll()).toEqual([expense]);
    const invalid = { ...backup, categories: [...backup.categories, { ...category, id: 'duplicate-name' }] };
    await expect(repos.backup.restore(invalid)).rejects.toThrow();
    expect(await repos.expenses.getAll()).toEqual([expense]);
    expect(await repos.categories.getAll()).toEqual([category]);
  });
});
