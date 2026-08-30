import type { AppDatabase } from '@/storage/db';
import type { ID } from '@/models/common';
import { isIncludedInAnalysis } from '@/models/expense';
import type { Expense } from '@/models/expense';
import { sumMoney, roundMoney } from '@/utils/money';
import {
  rangeToday,
  rangeThisWeek,
  rangeThisMonth,
  rangeThisYear,
  rangeLast30Days,
} from '@/utils/date';
import { bucketize } from '@/utils/timeBuckets';
import type {
  AnalyticsFilter,
  AnalyticsRepository,
  CategoryTotal,
  DashboardStats,
  ItemTotal,
  PaymentMethodTotal,
  TimeBucket,
  TimeGranularity,
  Totals,
} from '../AnalyticsRepository';

const expenseAmount = (expense: Expense): number => expense.amount;

export class DexieAnalyticsRepository implements AnalyticsRepository {
  private readonly db: AppDatabase;

  constructor(database: AppDatabase) {
    this.db = database;
  }

  async getDashboardStats(includeSkipped = false): Promise<DashboardStats> {
    const stored = await this.db.expenses.toArray();
    // Aggregates ignore skipped expenses (unless overridden); `recent` below
    // stays a plain record list regardless.
    const all = includeSkipped ? stored : stored.filter(isIncludedInAnalysis);

    const monthRange = rangeThisMonth();
    const monthRows = this.inRange(all, monthRange.from, monthRange.to);
    const monthByCategory = this.groupByCategory(monthRows);
    const monthByPayment = this.groupByPaymentMethod(monthRows);

    const now = new Date();
    const daysElapsed = now.getDate();
    const monthTotals = this.sumTotals(monthRows);
    const averageDailyThisMonth =
      daysElapsed > 0 ? roundMoney(monthTotals.total / daysElapsed) : 0;

    const last30 = rangeLast30Days();
    const last30Rows = this.inRange(all, last30.from, last30.to);

    return {
      today: this.totalsForRange(all, rangeToday()),
      week: this.totalsForRange(all, rangeThisWeek()),
      month: monthTotals,
      year: this.totalsForRange(all, rangeThisYear()),
      averageDailyThisMonth,
      largestExpense: this.largest(all),
      mostExpensiveCategory: monthByCategory[0] ?? null,
      mostUsedPaymentMethod: this.maxByCount(monthByPayment),
      topCategories: monthByCategory.slice(0, 5),
      recent: this.mostRecent(stored, 5),
      last30DaysDaily: this.bucketize(last30Rows, 'day', last30.from, last30.to),
    };
  }

  async totals(filter: AnalyticsFilter): Promise<Totals> {
    const rows = await this.load(filter);
    return this.sumTotals(rows);
  }

  async byCategory(filter: AnalyticsFilter): Promise<CategoryTotal[]> {
    const rows = await this.load(filter);
    return this.groupByCategory(rows);
  }

  async byPaymentMethod(filter: AnalyticsFilter): Promise<PaymentMethodTotal[]> {
    const rows = await this.load(filter);
    return this.groupByPaymentMethod(rows);
  }

  async byItem(filter: AnalyticsFilter, limit?: number): Promise<ItemTotal[]> {
    const rows = await this.load(filter);
    const grouped = this.groupByItem(rows);
    return limit !== undefined && limit > 0 ? grouped.slice(0, limit) : grouped;
  }

  async byTime(filter: AnalyticsFilter, granularity: TimeGranularity): Promise<TimeBucket[]> {
    const rows = await this.load(filter);
    const bounds = this.resolveBounds(filter, rows);
    if (!bounds) return [];
    return this.bucketize(rows, granularity, bounds.from, bounds.to);
  }

  listExpenses(filter: AnalyticsFilter): Promise<Expense[]> {
    return this.load(filter);
  }

  // Every analytics read goes through here, so skipped expenses are excluded
  // once — unless `includeSkipped` (the Settings → Analysis override) is set.
  private async load(filter: AnalyticsFilter): Promise<Expense[]> {
    const rows = await this.loadByDateRange(filter.from, filter.to);
    return rows.filter(
      (e) => (filter.includeSkipped === true || isIncludedInAnalysis(e)) && this.matchesFilter(e, filter),
    );
  }

  private loadByDateRange(from?: string, to?: string): Promise<Expense[]> {
    if (from !== undefined && to !== undefined) {
      return this.db.expenses.where('date').between(from, to, true, true).toArray();
    }
    if (from !== undefined) {
      return this.db.expenses.where('date').aboveOrEqual(from).toArray();
    }
    if (to !== undefined) {
      return this.db.expenses.where('date').belowOrEqual(to).toArray();
    }
    return this.db.expenses.toArray();
  }

  private matchesFilter(e: Expense, filter: AnalyticsFilter): boolean {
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
    if (filter.stores && filter.stores.length > 0) {
      const store = e.store?.trim();
      if (!store || !filter.stores.includes(store)) return false;
    }
    return true;
  }

  private inRange(rows: Expense[], from: string, to: string): Expense[] {
    return rows.filter((e) => e.date >= from && e.date <= to);
  }

  private totalsForRange(rows: Expense[], range: { from: string; to: string }): Totals {
    return this.sumTotals(this.inRange(rows, range.from, range.to));
  }

  private sumTotals(rows: Expense[]): Totals {
    return {
      total: sumMoney(rows.map((e) => e.amount)),
      count: rows.length,
      oneTimeTotal: sumMoney(rows.filter((e) => e.isOneTime === true).map((e) => e.amount)),
    };
  }

  private groupByCategory(rows: Expense[]): CategoryTotal[] {
    const amounts = new Map<ID, number[]>();
    const counts = new Map<ID, number>();
    for (const e of rows) {
      const list = amounts.get(e.categoryId);
      if (list) list.push(e.amount);
      else amounts.set(e.categoryId, [e.amount]);
      counts.set(e.categoryId, (counts.get(e.categoryId) ?? 0) + 1);
    }
    const result: CategoryTotal[] = [];
    for (const [categoryId, values] of amounts) {
      result.push({
        categoryId,
        total: sumMoney(values),
        count: counts.get(categoryId) ?? 0,
      });
    }
    return result.sort((a, b) => b.total - a.total);
  }

  private groupByPaymentMethod(rows: Expense[]): PaymentMethodTotal[] {
    const amounts = new Map<ID, number[]>();
    const counts = new Map<ID, number>();
    for (const e of rows) {
      const list = amounts.get(e.paymentMethodId);
      if (list) list.push(e.amount);
      else amounts.set(e.paymentMethodId, [e.amount]);
      counts.set(e.paymentMethodId, (counts.get(e.paymentMethodId) ?? 0) + 1);
    }
    const result: PaymentMethodTotal[] = [];
    for (const [paymentMethodId, values] of amounts) {
      result.push({
        paymentMethodId,
        total: sumMoney(values),
        count: counts.get(paymentMethodId) ?? 0,
      });
    }
    return result.sort((a, b) => b.total - a.total);
  }

  private groupByItem(rows: Expense[]): ItemTotal[] {
    const amounts = new Map<string, number[]>();
    const counts = new Map<string, number>();
    for (const e of rows) {
      const item = e.item?.trim() || 'Unknown';
      const list = amounts.get(item);
      if (list) list.push(e.amount);
      else amounts.set(item, [e.amount]);
      counts.set(item, (counts.get(item) ?? 0) + 1);
    }
    const result: ItemTotal[] = [];
    for (const [item, values] of amounts) {
      result.push({ item, total: sumMoney(values), count: counts.get(item) ?? 0 });
    }
    return result.sort((a, b) => b.total - a.total);
  }

  private largest(rows: Expense[]): Expense | null {
    let max: Expense | null = null;
    for (const e of rows) {
      if (!max || e.amount > max.amount) max = e;
    }
    return max;
  }

  private maxByCount(list: PaymentMethodTotal[]): PaymentMethodTotal | null {
    let max: PaymentMethodTotal | null = null;
    for (const item of list) {
      if (!max || item.count > max.count) max = item;
    }
    return max;
  }

  private mostRecent(rows: Expense[], limit: number): Expense[] {
    return [...rows]
      .sort((a, b) => {
        if (a.date !== b.date) return a.date < b.date ? 1 : -1;
        return b.createdAt - a.createdAt;
      })
      .slice(0, limit);
  }

  private resolveBounds(
    filter: AnalyticsFilter,
    rows: Expense[],
  ): { from: string; to: string } | null {
    let from = filter.from;
    let to = filter.to;
    if (from === undefined || to === undefined) {
      if (rows.length === 0 && from === undefined && to === undefined) return null;
      let min = rows[0]?.date;
      let max = rows[0]?.date;
      for (const e of rows) {
        if (min === undefined || e.date < min) min = e.date;
        if (max === undefined || e.date > max) max = e.date;
      }
      from = from ?? min;
      to = to ?? max;
    }
    if (from === undefined || to === undefined) return null;
    return { from, to };
  }

  private bucketize(
    rows: Expense[],
    granularity: TimeGranularity,
    from: string,
    to: string,
  ): TimeBucket[] {
    return bucketize(rows, granularity, from, to, expenseAmount);
  }
}
