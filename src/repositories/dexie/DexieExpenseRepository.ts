import { ExpenseQueryService } from '../ExpenseQueryService';
import type { AppDatabase } from '@/storage/db';
import type { ID } from '@/models/common';
import type { CreateExpense, Expense, UpdateExpense } from '@/models/expense';
import type {
  ExpenseQuery,
  ExpenseQueryResult,
  ExpenseRepository,
  ExpenseSuggestions,
} from '../ExpenseRepository';
import { newId } from '@/utils/id';
import { NotFoundError } from '@/utils/errors';

export class DexieExpenseRepository implements ExpenseRepository {
  private readonly db: AppDatabase;

  constructor(database: AppDatabase) {
    this.db = database;
  }

  getAll(): Promise<Expense[]> {
    return this.db.expenses.toArray();
  }

  getById(id: ID): Promise<Expense | undefined> {
    return this.db.expenses.get(id);
  }

  async create(input: CreateExpense): Promise<Expense> {
    const now = Date.now();
    const entity = this.toEntity(input, now);
    await this.db.expenses.add(entity);
    return entity;
  }

  async update(id: ID, patch: UpdateExpense): Promise<Expense> {
    const existing = await this.db.expenses.get(id);
    if (!existing) throw new NotFoundError(`Expense ${id} not found`);
    const updated: Expense = {
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: Date.now(),
    };
    await this.db.expenses.put(updated);
    return updated;
  }

  async delete(id: ID): Promise<void> {
    await this.db.expenses.delete(id);
  }

  async bulkCreate(inputs: CreateExpense[]): Promise<Expense[]> {
    const now = Date.now();
    const entities = inputs.map((input) => this.toEntity(input, now));
    await this.db.expenses.bulkAdd(entities);
    return entities;
  }

  count(): Promise<number> {
    return this.db.expenses.count();
  }

  async clear(): Promise<void> {
    await this.db.expenses.clear();
  }

  getByDateRange(from: string, to: string): Promise<Expense[]> {
    return this.db.expenses.where('date').between(from, to, true, true).toArray();
  }

  countByCategory(categoryId: ID): Promise<number> {
    return this.db.expenses.where('categoryId').equals(categoryId).count();
  }

  countByPaymentMethod(paymentMethodId: ID): Promise<number> {
    return this.db.expenses.where('paymentMethodId').equals(paymentMethodId).count();
  }

  async suggestValues(): Promise<ExpenseSuggestions> {
    const all = await this.db.expenses.toArray();
    const items = new Set<string>();
    const stores = new Set<string>();
    for (const expense of all) {
      const item = expense.item?.trim();
      if (item) items.add(item);
      const store = expense.store?.trim();
      if (store) stores.add(store);
    }
    const sorted = (values: Set<string>): string[] =>
      [...values].sort((a, b) => a.localeCompare(b));
    return { items: sorted(items), stores: sorted(stores) };
  }

  query(q: ExpenseQuery): Promise<ExpenseQueryResult> {
    return new ExpenseQueryService({
      expenses: (filter) => {
        if (filter?.dateFrom !== undefined && filter.dateTo !== undefined)
          return this.db.expenses
            .where('date')
            .between(filter.dateFrom, filter.dateTo, true, true)
            .toArray();
        if (filter?.dateFrom !== undefined)
          return this.db.expenses.where('date').aboveOrEqual(filter.dateFrom).toArray();
        if (filter?.dateTo !== undefined)
          return this.db.expenses.where('date').belowOrEqual(filter.dateTo).toArray();
        return this.db.expenses.toArray();
      },
      categories: () => this.db.categories.toArray(),
      paymentMethods: () => this.db.paymentMethods.toArray(),
    }).query(q);
  }

  private toEntity(input: CreateExpense, now: number): Expense {
    return {
      id: newId(),
      item: input.item,
      categoryId: input.categoryId,
      amount: input.amount,
      qty: input.qty,
      unit: input.unit,
      date: input.date,
      paymentMethodId: input.paymentMethodId,
      store: input.store,
      notes: input.notes,
      excludeFromAnalysis: input.excludeFromAnalysis,
      isOneTime: input.isOneTime,
      createdAt: now,
      updatedAt: now,
    };
  }
}
