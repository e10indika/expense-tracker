import { toCsv } from '@/utils/csv';
import type { ExpenseGrid } from './buildExpenseGrid';

// Serializes the grid to the same two-row-header matrix shown on screen:
// row 1 = Item, Total, then date labels (spanning each Qty/Price pair); row 2
// = Qty/Price, then item rows, then a Daily Total footer row.
export function buildGridCsv(grid: ExpenseGrid, formatDate: (iso: string) => string): string {
  const header1: Array<string | number> = ['Item', 'Total'];
  const header2: Array<string | number> = ['', ''];
  for (const date of grid.dates) {
    header1.push(formatDate(date), '');
    header2.push('Qty', 'Price');
  }

  const body = grid.rows.map((row) => {
    const cells: Array<string | number> = [row.item, row.total];
    for (const date of grid.dates) {
      const cell = row.cells[date];
      const qtyText =
        cell && cell.qty !== undefined
          ? `${cell.qty}${cell.unit ? ` ${cell.unit}` : ''}`
          : '';
      cells.push(qtyText, cell?.amount ?? '');
    }
    return cells;
  });

  const footer: Array<string | number> = ['Daily Total', grid.grandTotal];
  for (const date of grid.dates) {
    footer.push('', grid.dailyTotals[date]);
  }

  return toCsv([header1, header2, ...body, footer]);
}
