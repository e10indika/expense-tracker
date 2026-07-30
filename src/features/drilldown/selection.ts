import { bucketKeyOfISO, periodRangeOf } from '@/utils/timeBuckets';
import type { ID } from '@/models/common';
import type { Expense } from '@/models/expense';
import type { TimeGranularity } from '@/repositories';

// What the user clicked on in a chart or grid row. `label` is display-ready.
export type DrilldownSelection =
  | { kind: 'category'; label: string; categoryId: ID }
  | { kind: 'paymentMethod'; label: string; paymentMethodId: ID }
  | { kind: 'item'; label: string; item: string }
  | { kind: 'period'; label: string; periodKey: string; granularity: TimeGranularity };

export const SELECTION_KIND_LABELS: Record<DrilldownSelection['kind'], string> = {
  category: 'Category',
  paymentMethod: 'Payment method',
  item: 'Item',
  period: 'Period',
};

export const matchesSelection = (expense: Expense, selection: DrilldownSelection): boolean => {
  switch (selection.kind) {
    case 'category':
      return expense.categoryId === selection.categoryId;
    case 'paymentMethod':
      return expense.paymentMethodId === selection.paymentMethodId;
    case 'item':
      return (expense.item?.trim() || 'Unknown') === selection.item;
    case 'period':
      return bucketKeyOfISO(expense.date, selection.granularity) === selection.periodKey;
  }
};

// A period selection narrows the range to the clicked bucket; other kinds span the
// host view's whole range.
export const selectionRange = (
  selection: DrilldownSelection,
  base: { from: string; to: string },
): { from: string; to: string } => {
  if (selection.kind !== 'period') return base;
  const period = periodRangeOf(selection.periodKey, selection.granularity);
  return {
    from: period.from > base.from ? period.from : base.from,
    to: period.to < base.to ? period.to : base.to,
  };
};
