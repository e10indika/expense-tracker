import type { Repositories } from '@/repositories';
import { defaultBackup } from '@/storage/defaultBackup';

export async function clearAllExpenses(repos: Repositories): Promise<void> {
  await repos.expenses.clear();
}

export async function resetApplication(repos: Repositories): Promise<void> {
  await repos.backup.restore(defaultBackup());
}
