import { z } from 'zod';
import type { BaseEntity, ID } from './common';

export interface Expense extends BaseEntity {
  item: string;
  categoryId: ID;
  amount: number;
  qty?: number;
  unit?: string;
  date: string; // yyyy-MM-dd
  paymentMethodId: ID;
  store?: string;
  notes?: string;
  // When true the expense is kept as a record but left out of every aggregate
  // (Analytics, Dashboard, Item Grid). Absent means counted.
  excludeFromAnalysis?: boolean;
  // When true this is a one-off/non-recurring purchase (e.g. a big or unusual
  // buy). It still counts toward every total, but is called out separately so
  // regular spending for the period stays visible on its own.
  isOneTime?: boolean;
}

export const isIncludedInAnalysis = (expense: Expense): boolean =>
  expense.excludeFromAnalysis !== true;

export const expenseInputSchema = z.object({
  item: z.string().trim().min(1).max(200),
  categoryId: z.string().min(1),
  amount: z.number().positive().finite(),
  qty: z.number().positive().finite().optional(),
  unit: z.string().trim().max(20).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paymentMethodId: z.string().min(1),
  store: z.string().trim().max(120).optional(),
  notes: z.string().max(1000).optional(),
  excludeFromAnalysis: z.boolean().optional(),
  isOneTime: z.boolean().optional(),
});

export type ExpenseInput = z.infer<typeof expenseInputSchema>;
export type CreateExpense = ExpenseInput;
export type UpdateExpense = Partial<ExpenseInput>;
