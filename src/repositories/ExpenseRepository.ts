import type { CrudRepository } from './types';
import type { ID } from '@/models/common';
import type { CreateExpense, Expense, UpdateExpense } from '@/models/expense';

// Undefined means "no constraint" — both analysed and skipped expenses match.
export type AnalysisFilter = 'included' | 'skipped';

export interface ExpenseFilter {
  search?: string;
  categoryIds?: ID[];
  paymentMethodIds?: ID[];
  dateFrom?: string;
  dateTo?: string;
  minAmount?: number;
  maxAmount?: number;
  analysis?: AnalysisFilter;
}

export type ExpenseSortField =
  | 'date'
  | 'amount'
  | 'item'
  | 'createdAt'
  | 'category'
  | 'paymentMethod';

export interface ExpenseSort {
  field: ExpenseSortField;
  direction: 'asc' | 'desc';
}

export interface ExpenseQuery {
  filter?: ExpenseFilter;
  sort?: ExpenseSort;
  offset?: number;
  limit?: number;
}

export interface ExpenseQueryResult {
  items: Expense[];
  total: number;
}

export interface ExpenseSuggestions {
  items: string[];
  stores: string[];
}

export interface ExpenseRepository extends CrudRepository<Expense, CreateExpense, UpdateExpense> {
  query(q: ExpenseQuery): Promise<ExpenseQueryResult>;
  getByDateRange(from: string, to: string): Promise<Expense[]>;
  countByCategory(categoryId: ID): Promise<number>;
  countByPaymentMethod(paymentMethodId: ID): Promise<number>;
  suggestValues(): Promise<ExpenseSuggestions>;
}
