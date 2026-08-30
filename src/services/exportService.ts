import type { Repositories } from '@/repositories';
import type { ID } from '@/models/common';
import type { Expense } from '@/models/expense';
import type { BackupData } from '@/models/backup';
import { BACKUP_VERSION } from '@/models/backup';
import { toCsv } from '@/utils/csv';
import { todayISO } from '@/utils/date';

export const CSV_HEADER: readonly string[] = [
  'Date',
  'Purchase Item',
  'Category',
  'Amount',
  'Qty',
  'Unit',
  'Payment Method',
  'Store',
  'Notes',
  'One-time',
  'Skip Analysis',
];

export function buildExpensesCsv(
  expenses: Expense[],
  categoryNameById: Map<ID, string>,
  paymentNameById: Map<ID, string>,
): string {
  const rows: Array<Array<string | number>> = [[...CSV_HEADER]];
  for (const expense of expenses) {
    rows.push([
      expense.date,
      expense.item,
      categoryNameById.get(expense.categoryId) ?? '',
      expense.amount,
      expense.qty ?? '',
      expense.unit ?? '',
      paymentNameById.get(expense.paymentMethodId) ?? '',
      expense.store ?? '',
      expense.notes ?? '',
      expense.isOneTime === true ? 'Yes' : 'No',
      expense.excludeFromAnalysis === true ? 'Yes' : 'No',
    ]);
  }
  return toCsv(rows);
}

export async function buildBackupData(repos: Repositories): Promise<BackupData> {
  const [expenses, categories, paymentMethods, settings] = await Promise.all([
    repos.expenses.getAll(),
    repos.categories.getAll(),
    repos.paymentMethods.getAll(),
    repos.settings.get(),
  ]);
  return {
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    expenses,
    categories,
    paymentMethods,
    settings,
  };
}

export function downloadTextFile(filename: string, mime: string, content: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function exportExpensesCsv(
  repos: Repositories,
  categoryNameById: Map<ID, string>,
  paymentNameById: Map<ID, string>,
): Promise<void> {
  const expenses = await repos.expenses.getAll();
  const csv = buildExpensesCsv(expenses, categoryNameById, paymentNameById);
  downloadTextFile(`expenses-${todayISO()}.csv`, 'text/csv;charset=utf-8', csv);
}

export async function exportBackupJson(repos: Repositories): Promise<void> {
  const data = await buildBackupData(repos);
  const json = JSON.stringify(data, null, 2);
  downloadTextFile(
    `expense-tracker-backup-${todayISO()}.json`,
    'application/json;charset=utf-8',
    json,
  );
}
