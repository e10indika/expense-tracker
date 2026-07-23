import { toCsv } from '@/utils/csv';
import type { ExpenseGrid } from './buildExpenseGrid';

// Serializes the grid to the same two-row-header matrix shown on screen:
// row 1 = date labels (spanning each Qty/Price pair), row 2 = Qty/Price, then
// item rows, then a Daily Total footer row.
export function buildGridCsv(grid: ExpenseGrid, formatDate: (iso: string) => string): string {
  const header1: Array<string | number> = ['Item'];
  const header2: Array<string | number> = [''];
  for (const date of grid.dates) {
    header1.push(formatDate(date), '');
    header2.push('Qty', 'Price');
  }
  header1.push('Total');
  header2.push('');

  const body = grid.rows.map((row) => {
    const cells: Array<string | number> = [row.item];
    for (const date of grid.dates) {
      const cell = row.cells[date];
      const qtyText =
        cell && cell.qty !== undefined
          ? `${cell.qty}${cell.unit ? ` ${cell.unit}` : ''}`
          : '';
      cells.push(qtyText, cell?.amount ?? '');
    }
    cells.push(row.total);
    return cells;
  });

  const footer: Array<string | number> = ['Daily Total'];
  for (const date of grid.dates) {
    footer.push('', grid.dailyTotals[date]);
  }
  footer.push(grid.grandTotal);

  return toCsv([header1, header2, ...body, footer]);
}
