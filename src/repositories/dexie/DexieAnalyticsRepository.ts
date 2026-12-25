import type { AppDatabase } from '@/storage/db';
import { AnalyticsService } from '../AnalyticsService';

export class DexieAnalyticsRepository extends AnalyticsService {
  constructor(database: AppDatabase) {
    super((from, to) => {
      if (from !== undefined && to !== undefined)
        return database.expenses.where('date').between(from, to, true, true).toArray();
      if (from !== undefined) return database.expenses.where('date').aboveOrEqual(from).toArray();
      if (to !== undefined) return database.expenses.where('date').belowOrEqual(to).toArray();
      return database.expenses.toArray();
    });
  }
}
