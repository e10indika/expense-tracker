import { format, isValid, parse } from 'date-fns';
import type { Repositories } from '@/repositories';
import type { ID } from '@/models/common';
import type { CreateExpense, Expense } from '@/models/expense';
import type { Category } from '@/models/category';
import type { PaymentMethod } from '@/models/paymentMethod';
import { parseCsv } from '@/utils/csv';
import { DEFAULT_COLOR_PALETTE } from '@/constants/colors';
import { db } from '@/storage/db';
import {
  backupSchema,
  storedCategorySchema,
  storedExpenseSchema,
  storedPaymentMethodSchema,
} from '@/models/backup';

export interface ImportSummary {
  kind: 'csv' | 'json';
  imported: number;
  skipped: number;
  createdCategories: number;
  createdPaymentMethods: number;
  errors: string[];
}

const MAX_ERRORS = 50;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
// US-style (MM before dd) is tried before day-first for ambiguous slashed dates.
const ALT_DATE_FORMATS = [
  'MM/dd/yyyy',
  'M/d/yyyy',
  'dd/MM/yyyy',
  'd/M/yyyy',
  'yyyy/MM/dd',
  'MM-dd-yyyy',
  'dd-MM-yyyy',
  'dd MMM yyyy',
  'MMM d, yyyy',
];

const emptySummary = (kind: ImportSummary['kind']): ImportSummary => ({
  kind,
  imported: 0,
  skipped: 0,
  createdCategories: 0,
  createdPaymentMethods: 0,
  errors: [],
});

const addError = (errors: string[], reason: string): void => {
  if (errors.length < MAX_ERRORS) {
    errors.push(reason);
  } else if (errors.length === MAX_ERRORS) {
    errors.push('…additional errors omitted');
  }
};

const normalizeHeader = (cell: string): string => cell.trim().toLowerCase();

const parseAmount = (raw: string): number | null => {
  const cleaned = raw.replace(/[^0-9.-]/g, '');
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
};

const normalizeDate = (raw: string): string | null => {
  const value = raw.trim();
  if (value === '') return null;
  if (ISO_DATE_REGEX.test(value)) {
    const parsed = parse(value, 'yyyy-MM-dd', new Date());
    return isValid(parsed) ? value : null;
  }
  for (const fmt of ALT_DATE_FORMATS) {
    const parsed = parse(value, fmt, new Date());
    if (isValid(parsed)) return format(parsed, 'yyyy-MM-dd');
  }
  return null;
};

// CSV import: unknown non-empty category/payment names are CREATED and reused
// within the file; empty names fall back to a shared "Other" bucket (reusing
// the seeded "Other" entry, or creating one if absent). This is the robust
// option — no data row is dropped merely for lacking a category/payment.
export async function importExpensesFromCsv(
  text: string,
  repos: Repositories,
): Promise<ImportSummary> {
  const summary = emptySummary('csv');
  const rows = parseCsv(text);

  if (rows.length === 0) {
    addError(summary.errors, 'The file is empty.');
    return summary;
  }

  const header = rows[0];
  const headerIndex = new Map<string, number>();
  header.forEach((cell, index) => {
    const key = normalizeHeader(cell);
    if (!headerIndex.has(key)) headerIndex.set(key, index);
  });
  const findCol = (...names: string[]): number => {
    for (const name of names) {
      const index = headerIndex.get(name);
      if (index !== undefined) return index;
    }
    return -1;
  };

  const dateIdx = findCol('date');
  const itemIdx = findCol('purchase item', 'item');
  const amountIdx = findCol('amount');
  const qtyIdx = findCol('qty', 'quantity');
  const unitIdx = findCol('unit');
  const categoryIdx = findCol('category');
  const paymentIdx = findCol('payment method', 'payment');
  const storeIdx = findCol('store');
  const notesIdx = findCol('notes', 'note');
  const oneTimeIdx = findCol('one-time', 'one time', 'onetime');
  const skipAnalysisIdx = findCol('skip analysis', 'skipped', 'exclude from analysis');

  if (dateIdx < 0 || itemIdx < 0 || amountIdx < 0) {
    addError(
      summary.errors,
      'Missing required columns. Expected at least "Date", "Purchase Item" and "Amount".',
    );
    return summary;
  }

  const [categories, paymentMethods] = await Promise.all([
    repos.categories.getAll(),
    repos.paymentMethods.getAll(),
  ]);
  const categoryIdByName = new Map<string, ID>();
  for (const category of categories) categoryIdByName.set(category.nameLower, category.id);
  const paymentIdByName = new Map<string, ID>();
  for (const method of paymentMethods) paymentIdByName.set(method.nameLower, method.id);

  let colorCursor = 0;

  const resolveCategoryId = async (rawName: string): Promise<ID> => {
    const name = rawName.trim() || 'Other';
    const key = name.toLowerCase();
    const existing = categoryIdByName.get(key);
    if (existing !== undefined) return existing;
    const color = DEFAULT_COLOR_PALETTE[colorCursor % DEFAULT_COLOR_PALETTE.length];
    colorCursor += 1;
    const created = await repos.categories.create({ name, color, icon: 'category' });
    categoryIdByName.set(key, created.id);
    summary.createdCategories += 1;
    return created.id;
  };

  const resolvePaymentId = async (rawName: string): Promise<ID> => {
    const name = rawName.trim() || 'Other';
    const key = name.toLowerCase();
    const existing = paymentIdByName.get(key);
    if (existing !== undefined) return existing;
    const created = await repos.paymentMethods.create({ name, icon: 'wallet' });
    paymentIdByName.set(key, created.id);
    summary.createdPaymentMethods += 1;
    return created.id;
  };

  const toCreate: CreateExpense[] = [];

  for (let r = 1; r < rows.length; r += 1) {
    const row = rows[r];
    const lineNo = r + 1;
    if (row.every((cell) => cell.trim() === '')) continue;

    const item = (row[itemIdx] ?? '').trim();
    if (item === '') {
      summary.skipped += 1;
      addError(summary.errors, `Row ${lineNo}: missing purchase item.`);
      continue;
    }

    const amountRaw = (row[amountIdx] ?? '').trim();
    const amount = parseAmount(amountRaw);
    if (amount === null) {
      summary.skipped += 1;
      addError(summary.errors, `Row ${lineNo}: invalid amount "${amountRaw}".`);
      continue;
    }

    const dateRaw = (row[dateIdx] ?? '').trim();
    const date = normalizeDate(dateRaw);
    if (date === null) {
      summary.skipped += 1;
      addError(summary.errors, `Row ${lineNo}: unrecognised date "${dateRaw}".`);
      continue;
    }

    try {
      const categoryName = categoryIdx >= 0 ? (row[categoryIdx] ?? '') : '';
      const paymentName = paymentIdx >= 0 ? (row[paymentIdx] ?? '') : '';
      const categoryId = await resolveCategoryId(categoryName);
      const paymentMethodId = await resolvePaymentId(paymentName);
      const store = storeIdx >= 0 ? (row[storeIdx] ?? '').trim() : '';
      const notes = notesIdx >= 0 ? (row[notesIdx] ?? '').trim() : '';
      const qtyRaw = qtyIdx >= 0 ? (row[qtyIdx] ?? '').trim() : '';
      const qtyValue = qtyRaw === '' ? NaN : Number(qtyRaw.replace(/[^0-9.]/g, ''));
      const qty = Number.isFinite(qtyValue) && qtyValue > 0 ? qtyValue : undefined;
      const unit = unitIdx >= 0 ? (row[unitIdx] ?? '').trim() : '';
      const expense: CreateExpense = {
        item,
        categoryId,
        amount,
        date,
        paymentMethodId,
      };
      const skipRaw =
        skipAnalysisIdx >= 0 ? (row[skipAnalysisIdx] ?? '').trim().toLowerCase() : '';
      const oneTimeRaw = oneTimeIdx >= 0 ? (row[oneTimeIdx] ?? '').trim().toLowerCase() : '';
      if (store !== '') expense.store = store;
      if (qty !== undefined) expense.qty = qty;
      if (unit !== '') expense.unit = unit;
      if (notes !== '') expense.notes = notes;
      if (skipRaw === 'yes' || skipRaw === 'true' || skipRaw === '1') {
        expense.excludeFromAnalysis = true;
      }
      if (oneTimeRaw === 'yes' || oneTimeRaw === 'true' || oneTimeRaw === '1') {
        expense.isOneTime = true;
      }
      toCreate.push(expense);
    } catch (error) {
      summary.skipped += 1;
      addError(
        summary.errors,
        `Row ${lineNo}: ${error instanceof Error ? error.message : 'could not resolve category or payment method'}.`,
      );
    }
  }

  if (toCreate.length > 0) {
    await repos.expenses.bulkCreate(toCreate);
  }
  summary.imported = toCreate.length;
  return summary;
}

// JSON import is a full REPLACE. All expenses/categories/payment methods are
// cleared, then the validated entities are inserted with their original ids
// (preserving referential integrity), individually-invalid entries are skipped
// and counted, and the editable settings fields are restored.
export async function importBackupFromJson(
  text: string,
  repos: Repositories,
): Promise<ImportSummary> {
  const summary = emptySummary('json');

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    addError(summary.errors, 'The file is not valid JSON.');
    return summary;
  }

  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) {
    addError(summary.errors, 'The file is not a recognised backup.');
    return summary;
  }
  const backup = parsed.data;

  const validCategories: Category[] = [];
  for (const entry of backup.categories) {
    const result = storedCategorySchema.safeParse(entry);
    if (result.success) validCategories.push(result.data);
    else {
      summary.skipped += 1;
      addError(summary.errors, 'Skipped an invalid category entry.');
    }
  }

  const validPaymentMethods: PaymentMethod[] = [];
  for (const entry of backup.paymentMethods) {
    const result = storedPaymentMethodSchema.safeParse(entry);
    if (result.success) validPaymentMethods.push(result.data);
    else {
      summary.skipped += 1;
      addError(summary.errors, 'Skipped an invalid payment method entry.');
    }
  }

  const validExpenses: Expense[] = [];
  for (const entry of backup.expenses) {
    const result = storedExpenseSchema.safeParse(entry);
    if (result.success) validExpenses.push(result.data);
    else {
      summary.skipped += 1;
      addError(summary.errors, 'Skipped an invalid expense entry.');
    }
  }

  await db.transaction('rw', db.expenses, db.categories, db.paymentMethods, async () => {
    await db.expenses.clear();
    await db.categories.clear();
    await db.paymentMethods.clear();
    if (validCategories.length > 0) await db.categories.bulkPut(validCategories);
    if (validPaymentMethods.length > 0) await db.paymentMethods.bulkPut(validPaymentMethods);
    if (validExpenses.length > 0) await db.expenses.bulkPut(validExpenses);
  });

  const categoryIds = new Set(validCategories.map((c) => c.id));
  const paymentIds = new Set(validPaymentMethods.map((p) => p.id));
  const { settings } = backup;
  await repos.settings.update({
    themeMode: settings.themeMode,
    currency: settings.currency,
    decimalPrecision: settings.decimalPrecision,
    defaultCategoryId:
      settings.defaultCategoryId && categoryIds.has(settings.defaultCategoryId)
        ? settings.defaultCategoryId
        : null,
    defaultPaymentMethodId:
      settings.defaultPaymentMethodId && paymentIds.has(settings.defaultPaymentMethodId)
        ? settings.defaultPaymentMethodId
        : null,
    dateFormat: settings.dateFormat,
    includeExcludedInAnalysis: settings.includeExcludedInAnalysis,
  });

  summary.imported = validExpenses.length;
  summary.createdCategories = validCategories.length;
  summary.createdPaymentMethods = validPaymentMethods.length;
  return summary;
}
