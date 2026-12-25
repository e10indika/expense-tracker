import type { BackupData } from '@/models/backup';
import { DEFAULT_SETTINGS } from '@/models/settings';
import { DEFAULT_CATEGORIES, DEFAULT_PAYMENT_METHODS } from '@/constants/defaults';

export function defaultBackup(): BackupData {
  const now = Date.now();
  const named = <T extends { name: string }>(rows: readonly T[]) =>
    rows.map((r, i) => ({
      ...r,
      id: crypto.randomUUID(),
      nameLower: r.name.toLowerCase(),
      isDefault: true,
      sortOrder: i,
      createdAt: now,
      updatedAt: now,
    }));
  return {
    version: 1,
    exportedAt: new Date(now).toISOString(),
    expenses: [],
    categories: named(DEFAULT_CATEGORIES),
    paymentMethods: named(DEFAULT_PAYMENT_METHODS),
    settings: { ...DEFAULT_SETTINGS, updatedAt: now },
  };
}
