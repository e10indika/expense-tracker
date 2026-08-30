import type { Expense } from '@/models/expense';
import { roundMoney, sumMoney } from '@/utils/money';

export interface GridCell {
  qty?: number;
  unit?: string;
  amount: number;
}

export interface GridRow {
  item: string;
  cells: Record<string, GridCell>;
  total: number;
  // True when any expense contributing to this item in the visible period is
  // flagged `isOneTime`, so the row can be marked in the UI.
  hasOneTime: boolean;
}

export interface ExpenseGrid {
  dates: string[];
  rows: GridRow[];
  dailyTotals: Record<string, number>;
  grandTotal: number;
}

interface CellAccumulator {
  amounts: number[];
  qtys: number[];
  units: Set<string>;
}

// Pivots expenses into an items x dates matrix. Columns are only the dates that
// actually have expenses. Money is summed via sumMoney to avoid float drift. A
// cell's unit is set only when every contributing expense shares the same one.
export function buildExpenseGrid(expenses: Expense[], precision = 2): ExpenseGrid {
  const dateSet = new Set<string>();
  const itemMap = new Map<string, Map<string, CellAccumulator>>();
  const itemHasOneTime = new Map<string, boolean>();

  for (const expense of expenses) {
    const item = expense.item?.trim() || 'Unknown';
    dateSet.add(expense.date);
    if (expense.isOneTime === true) itemHasOneTime.set(item, true);
    let byDate = itemMap.get(item);
    if (!byDate) {
      byDate = new Map<string, CellAccumulator>();
      itemMap.set(item, byDate);
    }
    let accumulator = byDate.get(expense.date);
    if (!accumulator) {
      accumulator = { amounts: [], qtys: [], units: new Set<string>() };
      byDate.set(expense.date, accumulator);
    }
    accumulator.amounts.push(expense.amount);
    if (typeof expense.qty === 'number' && Number.isFinite(expense.qty)) {
      accumulator.qtys.push(expense.qty);
    }
    const unit = expense.unit?.trim();
    if (unit) accumulator.units.add(unit);
  }

  const dates = [...dateSet].sort();
  const rows: GridRow[] = [...itemMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([item, byDate]) => {
      const cells: Record<string, GridCell> = {};
      const rowAmounts: number[] = [];
      for (const date of dates) {
        const accumulator = byDate.get(date);
        if (!accumulator) continue;
        const amount = sumMoney(accumulator.amounts, precision);
        const qty =
          accumulator.qtys.length > 0
            ? roundMoney(
                accumulator.qtys.reduce((sum, value) => sum + value, 0),
                3,
              )
            : undefined;
        const unit = accumulator.units.size === 1 ? [...accumulator.units][0] : undefined;
        cells[date] = { qty, unit, amount };
        rowAmounts.push(amount);
      }
      return {
        item,
        cells,
        total: sumMoney(rowAmounts, precision),
        hasOneTime: itemHasOneTime.get(item) ?? false,
      };
    });

  const dailyTotals: Record<string, number> = {};
  for (const date of dates) {
    const amounts: number[] = [];
    for (const row of rows) {
      const cell = row.cells[date];
      if (cell) amounts.push(cell.amount);
    }
    dailyTotals[date] = sumMoney(amounts, precision);
  }

  const grandTotal = sumMoney(
    rows.map((row) => row.total),
    precision,
  );

  return { dates, rows, dailyTotals, grandTotal };
}
