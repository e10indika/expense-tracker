import type { AppDatabase } from '@/storage/db';
import type { ID } from '@/models/common';
import { isIncludedInAnalysis } from '@/models/expense';
import type { CreateExpense, Expense, UpdateExpense } from '@/models/expense';
import type {
  ExpenseFilter,
  ExpenseQuery,
  ExpenseQueryResult,
  ExpenseRepository,
  ExpenseSort,
  ExpenseSortField,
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

  async query(q: ExpenseQuery): Promise<ExpenseQueryResult> {
    const filter = q.filter ?? {};
    const term = filter.search?.trim().toLowerCase() ?? '';
    const sortField = q.sort?.field ?? 'date';
    const needsNames =
      term.length > 0 || sortField === 'category' || sortField === 'paymentMethod';

    const [rows, names] = await Promise.all([
      this.loadByDateRange(filter),
      needsNames ? this.loadNameMaps() : Promise.resolve(undefined),
    ]);

    const searchMatch =
      term.length > 0 && names ? this.resolveSearchMatch(term, names) : undefined;

    const filtered = rows.filter((e) => this.matches(e, filter, searchMatch));
    const total = filtered.length;
    const sorted = this.sortRows(filtered, q.sort, names);
    const offset = q.offset ?? 0;
    const items =
      q.limit === undefined ? sorted.slice(offset) : sorted.slice(offset, offset + q.limit);
    return { items, total };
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

  private loadByDateRange(filter: ExpenseFilter): Promise<Expense[]> {
    if (filter.dateFrom !== undefined && filter.dateTo !== undefined) {
      return this.db.expenses
        .where('date')
        .between(filter.dateFrom, filter.dateTo, true, true)
        .toArray();
    }
    if (filter.dateFrom !== undefined) {
      return this.db.expenses.where('date').aboveOrEqual(filter.dateFrom).toArray();
    }
    if (filter.dateTo !== undefined) {
      return this.db.expenses.where('date').belowOrEqual(filter.dateTo).toArray();
    }
    return this.db.expenses.toArray();
  }

  private matches(e: Expense, filter: ExpenseFilter, searchMatch?: SearchMatch): boolean {
    if (
      filter.categoryIds &&
      filter.categoryIds.length > 0 &&
      !filter.categoryIds.includes(e.categoryId)
    ) {
      return false;
    }
    if (
      filter.paymentMethodIds &&
      filter.paymentMethodIds.length > 0 &&
      !filter.paymentMethodIds.includes(e.paymentMethodId)
    ) {
      return false;
    }
    if (filter.minAmount !== undefined && e.amount < filter.minAmount) return false;
    if (filter.maxAmount !== undefined && e.amount > filter.maxAmount) return false;
    if (filter.analysis === 'included' && !isIncludedInAnalysis(e)) return false;
    if (filter.analysis === 'skipped' && isIncludedInAnalysis(e)) return false;
    if (searchMatch) {
      const inItem = e.item.toLowerCase().includes(searchMatch.term);
      const inNotes = e.notes ? e.notes.toLowerCase().includes(searchMatch.term) : false;
      const inStore = e.store ? e.store.toLowerCase().includes(searchMatch.term) : false;
      const inCategory = searchMatch.categoryIds.has(e.categoryId);
      const inPayment = searchMatch.paymentMethodIds.has(e.paymentMethodId);
      if (!inItem && !inNotes && !inStore && !inCategory && !inPayment) return false;
    }
    return true;
  }

  private async loadNameMaps(): Promise<NameMaps> {
    const [categories, paymentMethods] = await Promise.all([
      this.db.categories.toArray(),
      this.db.paymentMethods.toArray(),
    ]);
    const categoryNameById = new Map<ID, string>();
    for (const category of categories) categoryNameById.set(category.id, category.name);
    const paymentMethodNameById = new Map<ID, string>();
    for (const method of paymentMethods) paymentMethodNameById.set(method.id, method.name);
    return { categoryNameById, paymentMethodNameById };
  }

  private resolveSearchMatch(term: string, names: NameMaps): SearchMatch {
    const categoryIds = new Set<ID>();
    for (const [id, name] of names.categoryNameById) {
      if (name.toLowerCase().includes(term)) categoryIds.add(id);
    }
    const paymentMethodIds = new Set<ID>();
    for (const [id, name] of names.paymentMethodNameById) {
      if (name.toLowerCase().includes(term)) paymentMethodIds.add(id);
    }
    return { term, categoryIds, paymentMethodIds };
  }

  private sortRows(rows: Expense[], sort: ExpenseSort | undefined, names: NameMaps | undefined): Expense[] {
    const field = sort?.field ?? 'date';
    const dir = (sort?.direction ?? 'desc') === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => this.compare(a, b, field, names) * dir);
  }

  private compare(
    a: Expense,
    b: Expense,
    field: ExpenseSortField,
    names: NameMaps | undefined,
  ): number {
    switch (field) {
      case 'amount':
        return a.amount - b.amount;
      case 'item':
        return a.item.localeCompare(b.item);
      case 'createdAt':
        return a.createdAt - b.createdAt;
      case 'category': {
        const an = names?.categoryNameById.get(a.categoryId) ?? '';
        const bn = names?.categoryNameById.get(b.categoryId) ?? '';
        return an.localeCompare(bn);
      }
      case 'paymentMethod': {
        const an = names?.paymentMethodNameById.get(a.paymentMethodId) ?? '';
        const bn = names?.paymentMethodNameById.get(b.paymentMethodId) ?? '';
        return an.localeCompare(bn);
      }
      case 'date':
        return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
    }
  }
}

interface NameMaps {
  categoryNameById: Map<ID, string>;
  paymentMethodNameById: Map<ID, string>;
}

interface SearchMatch {
  term: string;
  categoryIds: Set<ID>;
  paymentMethodIds: Set<ID>;
}
