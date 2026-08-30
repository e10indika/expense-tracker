import { z } from 'zod';
import type { Expense } from './expense';
import type { Category } from './category';
import type { PaymentMethod } from './paymentMethod';
import type { AppSettings } from './settings';

export const BACKUP_VERSION = 1;

export interface BackupData {
  version: number;
  exportedAt: string;
  expenses: Expense[];
  categories: Category[];
  paymentMethods: PaymentMethod[];
  settings: AppSettings;
}

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

// Validates a single stored expense; fills timestamps if a hand-edited backup
// omitted them. Emits a value structurally assignable to `Expense`.
export const storedExpenseSchema = z
  .object({
    id: z.string().min(1),
    item: z.string().trim().min(1),
    categoryId: z.string().min(1),
    amount: z.number().finite().positive(),
    qty: z.number().finite().positive().optional(),
    unit: z.string().optional(),
    date: z.string().regex(ISO_DATE_REGEX),
    paymentMethodId: z.string().min(1),
    store: z.string().optional(),
    notes: z.string().optional(),
    excludeFromAnalysis: z.boolean().optional(),
    isOneTime: z.boolean().optional(),
    createdAt: z.number().finite().optional(),
    updatedAt: z.number().finite().optional(),
  })
  .transform((e) => {
    const now = Date.now();
    return {
      id: e.id,
      item: e.item,
      categoryId: e.categoryId,
      amount: e.amount,
      qty: e.qty,
      unit: e.unit,
      date: e.date,
      paymentMethodId: e.paymentMethodId,
      store: e.store,
      notes: e.notes,
      excludeFromAnalysis: e.excludeFromAnalysis,
      isOneTime: e.isOneTime,
      createdAt: e.createdAt ?? now,
      updatedAt: e.updatedAt ?? now,
    };
  });

export const storedCategorySchema = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1),
    nameLower: z.string().optional(),
    color: z.string().min(1),
    icon: z.string().min(1),
    isDefault: z.boolean().optional(),
    sortOrder: z.number().finite().optional(),
    createdAt: z.number().finite().optional(),
    updatedAt: z.number().finite().optional(),
  })
  .transform((c) => {
    const now = Date.now();
    return {
      id: c.id,
      name: c.name,
      nameLower: (c.nameLower ?? c.name).toLowerCase(),
      color: c.color,
      icon: c.icon,
      isDefault: c.isDefault ?? false,
      sortOrder: c.sortOrder ?? 0,
      createdAt: c.createdAt ?? now,
      updatedAt: c.updatedAt ?? now,
    };
  });

export const storedPaymentMethodSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1),
    nameLower: z.string().optional(),
    icon: z.string().min(1),
    color: z.string().min(1).optional(),
    isDefault: z.boolean().optional(),
    sortOrder: z.number().finite().optional(),
    createdAt: z.number().finite().optional(),
    updatedAt: z.number().finite().optional(),
  })
  .transform((p) => {
    const now = Date.now();
    return {
      id: p.id,
      name: p.name,
      nameLower: (p.nameLower ?? p.name).toLowerCase(),
      icon: p.icon,
      color: p.color,
      isDefault: p.isDefault ?? false,
      sortOrder: p.sortOrder ?? 0,
      createdAt: p.createdAt ?? now,
      updatedAt: p.updatedAt ?? now,
    };
  });

// Lenient: each field falls back to a sane default so a partially-corrupt
// settings block never blocks a data restore.
export const storedSettingsSchema = z.object({
  themeMode: z.enum(['light', 'dark', 'system']).catch('system'),
  currency: z.string().min(1).catch('USD'),
  decimalPrecision: z.number().int().min(0).max(3).catch(2),
  defaultCategoryId: z.string().nullable().catch(null),
  defaultPaymentMethodId: z.string().nullable().catch(null),
  dateFormat: z.string().min(1).catch('yyyy-MM-dd'),
  includeExcludedInAnalysis: z.boolean().catch(false),
});

// Structural gate for the file. Individual array elements are re-validated by
// the import service (with the stored*Schema above) so that a single bad row
// is skipped rather than failing the whole restore.
export const backupSchema = z.object({
  version: z.number().catch(BACKUP_VERSION),
  exportedAt: z.string().catch(''),
  expenses: z.array(z.unknown()).catch([]),
  categories: z.array(z.unknown()).catch([]),
  paymentMethods: z.array(z.unknown()).catch([]),
  settings: storedSettingsSchema.catch({
    themeMode: 'system',
    currency: 'USD',
    decimalPrecision: 2,
    defaultCategoryId: null,
    defaultPaymentMethodId: null,
    dateFormat: 'yyyy-MM-dd',
    includeExcludedInAnalysis: false,
  }),
});

export type StoredExpense = z.infer<typeof storedExpenseSchema>;
export type StoredCategory = z.infer<typeof storedCategorySchema>;
export type StoredPaymentMethod = z.infer<typeof storedPaymentMethodSchema>;
export type StoredSettings = z.infer<typeof storedSettingsSchema>;
export type ParsedBackup = z.infer<typeof backupSchema>;
