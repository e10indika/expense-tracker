import type { ID } from '@/models/common';
import { isIncludedInAnalysis } from '@/models/expense';
import type { Expense } from '@/models/expense';
import type { Category } from '@/models/category';
import type { PaymentMethod } from '@/models/paymentMethod';
import type {
  ExpenseFilter,
  ExpenseQuery,
  ExpenseQueryResult,
  ExpenseSort,
  ExpenseSortField,
} from './ExpenseRepository';

export class ExpenseQueryService {
  private readonly source: {
    expenses: (filter?: ExpenseFilter) => Promise<Expense[]>;
    categories: () => Promise<Category[]>;
    paymentMethods: () => Promise<PaymentMethod[]>;
  };
  constructor(source: ExpenseQueryService['source']) {
    this.source = source;
  }
  async query(q: ExpenseQuery): Promise<ExpenseQueryResult> {
    const filter = q.filter ?? {};
    const term = filter.search?.trim().toLowerCase() ?? '';
    const sortField = q.sort?.field ?? 'date';
    const needsNames = term.length > 0 || sortField === 'category' || sortField === 'paymentMethod';

    const [rows, names] = await Promise.all([
      this.loadByDateRange(filter),
      needsNames ? this.loadNameMaps() : Promise.resolve(undefined),
    ]);

    const searchMatch = term.length > 0 && names ? this.resolveSearchMatch(term, names) : undefined;

    const filtered = rows.filter((e) => this.matches(e, filter, searchMatch));
    const total = filtered.length;
    const sorted = this.sortRows(filtered, q.sort, names);
    const offset = q.offset ?? 0;
    const items =
      q.limit === undefined ? sorted.slice(offset) : sorted.slice(offset, offset + q.limit);
    return { items, total };
  }

  private async loadByDateRange(filter: ExpenseFilter): Promise<Expense[]> {
    return (await this.source.expenses(filter)).filter(
      (e) =>
        (!filter.dateFrom || e.date >= filter.dateFrom) &&
        (!filter.dateTo || e.date <= filter.dateTo),
    );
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
      this.source.categories(),
      this.source.paymentMethods(),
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

  private sortRows(
    rows: Expense[],
    sort: ExpenseSort | undefined,
    names: NameMaps | undefined,
  ): Expense[] {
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
