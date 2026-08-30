# 13. The Item Grid 🟡

Open the **Item Grid** screen and you'll see something that looks nothing like the rest of
the app: a spreadsheet. Items down the left, dates across the top, quantity and price in
every cell, totals along the edges.

```
                 Mon        Tue        Wed
                 Jul 27     Jul 28     Jul 29
Item             Qty Price  Qty Price  Qty Price   Total
─────────────────────────────────────────────────────────
Bananas          1 kg  2.40            2 kg  4.80    7.20
Coffee                       4.50                    4.50
Milk             2 l   3.10                          3.10
─────────────────────────────────────────────────────────
Daily Total           5.50        4.50        4.80   14.80
```

This guide explains how a flat list of expenses becomes that shape, and why the code is
split the way it is. It builds on [Guide 10](./10-charts-and-analytics.md).

---

## Why this screen exists

The Expenses table answers "what did I spend?" — one row per transaction, newest first. But
if you shop for groceries every few days, the question you actually want answered is
different: *"am I buying more bananas than I think, and is the price creeping up?"*

That question needs the data turned sideways. One row per **item**, one column per **date**.
That rearrangement has a name.

> **Pivot table** = a table where one field becomes the rows, another becomes the columns,
> and the cells hold the summarised values where a row and a column meet.

Spreadsheets have had this feature for decades. We're going to build a small one.

---

## The shape of the answer

Before writing any logic, it helps to decide what the finished data should look like. Here's
the type (`src/features/grid/buildExpenseGrid.ts`):

```ts
export interface GridCell {
  qty?: number;
  unit?: string;
  amount: number;
}

export interface GridRow {
  item: string;
  cells: Record<string, GridCell>;   // keyed by date, e.g. cells['2026-07-28']
  total: number;
}

export interface ExpenseGrid {
  dates: string[];                        // the column headers, sorted
  rows: GridRow[];                        // one per item, alphabetical
  dailyTotals: Record<string, number>;    // the footer row
  grandTotal: number;                     // the bottom-right corner
}
```

Notice that this is **just data** — no React, no HTML, no colors. `buildExpenseGrid` is a
plain function: expenses in, `ExpenseGrid` out. That's deliberate, and it's a habit worth
copying: the hard thinking (grouping, summing) happens in a function you could test in
isolation, and the component's only job is to draw the result.

> **`Record<string, GridCell>`** means "an object whose keys are strings and whose values are
> `GridCell`s." Using an object keyed by date, rather than an array, means a row doesn't need
> a placeholder for every date it has nothing on — `row.cells[date]` is simply `undefined`.

---

## Step 1: one pass to accumulate

The function walks every expense exactly once, filing each into a nested lookup —
`item → date → the numbers seen so far`:

```ts
const dateSet = new Set<string>();
const itemMap = new Map<string, Map<string, CellAccumulator>>();

for (const expense of expenses) {
  const item = expense.item?.trim() || 'Unknown';
  dateSet.add(expense.date);
  // …find or create itemMap.get(item), then byDate.get(expense.date)…
  accumulator.amounts.push(expense.amount);
  if (typeof expense.qty === 'number' && Number.isFinite(expense.qty)) {
    accumulator.qtys.push(expense.qty);
  }
  const unit = expense.unit?.trim();
  if (unit) accumulator.units.add(unit);
}
```

Three details are doing real work here:

- **`Set`** collects the distinct dates. A `Set` refuses duplicates automatically, so ten
  expenses on Tuesday still produce one Tuesday column.
- **`item.trim() || 'Unknown'`** normalises the row key. The exact same expression appears in
  `groupByItem` (the analytics grouping) and in `matchesSelection` (the drill-down). If they
  disagreed, clicking a grid row would show the wrong expenses.
- **`units` is a `Set`, not a single value.** We'll see why in a moment.

`CellAccumulator` collects *lists* rather than running totals:

```ts
interface CellAccumulator {
  amounts: number[];
  qtys: number[];
  units: Set<string>;
}
```

Why keep the whole list instead of adding as we go? Because money must be summed by
`sumMoney`, which needs all the values at once to convert them to whole cents and back
([Guide 10](./10-charts-and-analytics.md)). Collect first, sum once.

---

## Step 2: build the rows

Now the accumulated data becomes rows, in a stable order:

```ts
const dates = [...dateSet].sort();
const rows: GridRow[] = [...itemMap.entries()]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([item, byDate]) => {
    // …for each date, turn the accumulator into a GridCell…
  });
```

- `dates` sorts as plain text — which works precisely because dates are stored as
  `yyyy-MM-dd` ([Guide 5](./05-the-data-layer.md)). No date parsing needed to order columns.
- Items sort with `localeCompare`, so accented and non-English names order sensibly.
- **Columns are observed, not generated.** Only dates that actually have expenses become
  columns. A month with ten shopping trips is ten columns wide, not thirty — the table stays
  readable and narrow.

### The unit question

Here's the subtle bit. What unit should a cell show if you bought bananas twice on the same
day — once as `2 kg` and once as `3 pack`?

```ts
const unit = accumulator.units.size === 1 ? [...accumulator.units][0] : undefined;
```

If every contributing expense agrees on the unit, show it. If they disagree, show the summed
quantity with **no** unit rather than a confidently wrong one. That's why `units` was a
`Set`: `size === 1` is the cheapest possible way to ask "did everyone agree?"

This kind of decision comes up constantly when summarising data, and "say nothing rather than
something misleading" is usually the right answer.

---

## Step 3: totals that agree with each other

There are three kinds of total, and they're all computed from the cells rather than tracked
during the loop:

```ts
// per row: sum the row's own cells      → row.total
// per column: sum that date's cells across all rows → dailyTotals[date]
// overall: sum the row totals            → grandTotal
```

Because all three go through `sumMoney`, the bottom-right corner equals the sum of the row
totals **and** the sum of the daily totals. If you'd added floats incrementally instead, those
two paths could disagree by a cent — and a table where the totals don't tie out destroys
trust instantly.

The page passes your configured precision in, so rounding matches the rest of the app:

```ts
const grid = useMemo(
  () => buildExpenseGrid((data ?? []).filter(isIncludedInAnalysis), decimals),
  [data, decimals],
);
```

Spot the `filter(isIncludedInAnalysis)`: the grid is an **aggregate** view, so expenses you
marked "skip analysis" are left out — same as the Dashboard and Analytics.
[Guide 14](./14-drilldown-and-skip-analysis.md) covers that flag.

---

## Browsing by period

The grid always shows one period at a time, with ◀ ▶ arrows and a **Today** button. That
navigation is pure state math in `src/features/grid/gridFilterState.ts` — no React at all:

```ts
export interface GridFilterState {
  period: GridPeriod;      // 'thisWeek' | 'thisMonth' | 'custom'
  anchor: string;          // a date inside the period you're viewing
  customFrom: string;
  customTo: string;
}
```

The clever piece is `anchor`. Rather than storing "the week starting 2026-07-27", it stores
*any* date inside the period you're looking at, and derives the range on demand:

```ts
export const resolveGridRange = (state: GridFilterState): { from: string; to: string } => {
  switch (state.period) {
    case 'thisWeek':  return rangeWeekOf(state.anchor);
    case 'thisMonth': return rangeMonthOf(state.anchor);
    case 'custom':    return normalizedCustom(state);
  }
};
```

That makes stepping trivial — move the anchor and the range follows:

```ts
export const shiftGridPeriod = (state: GridFilterState, direction: 1 | -1): GridFilterState => {
  switch (state.period) {
    case 'thisWeek':  return { ...state, anchor: addWeeksISO(state.anchor, direction) };
    case 'thisMonth': return { ...state, anchor: addMonthsISO(state.anchor, direction) };
    case 'custom': { /* slide the range by its own length */ }
  }
};
```

It also means switching from Weekly to Monthly keeps you in the *same* part of the calendar,
because the anchor never moved. And a custom range shifts by its own length, so "◀" on a
10-day range steps back exactly 10 days.

Two habits to notice:

- **Every function returns a new object** (`{ ...state, anchor: … }`) instead of editing the
  old one. React only re-renders when it sees a *new* value, so this isn't stylistic — mutating
  `state.anchor` in place would leave the screen frozen.
- **`normalizedCustom` swaps `from` and `to` if you enter them backwards**, so a mistyped
  range shows data instead of nothing.

---

## Drawing it

`ExpenseGridPage.tsx` is mostly MUI table markup, but two CSS tricks make it usable:

```ts
const stickyLeft = (zIndex: number) =>
  ({ position: 'sticky', left: 0, bgcolor: 'background.paper', zIndex }) as const;
```

The Item column stays put while you scroll sideways, and `<Table stickyHeader>` keeps the
date headers visible while you scroll down. The **opaque background** matters: without
`bgcolor`, scrolled cells would show through the sticky column.

The header is two rows tall. The date row uses `colSpan={2}` so each date label spans its
Qty/Price pair, while the Item and Total cells use `rowSpan={2}` to bridge both rows.

---

## Exporting what you see

`exportGridCsv.ts` writes the same matrix to a spreadsheet — including both header rows and
the Daily Total footer:

```ts
const header1: Array<string | number> = ['Item'];
const header2: Array<string | number> = [''];
for (const date of grid.dates) {
  header1.push(formatDate(date), '');   // the label, then a blank under the span
  header2.push('Qty', 'Price');
}
```

Notice it takes `formatDate` as a **parameter** rather than importing a formatter. The page
passes one built from your saved date-format setting. That keeps this file pure — it has no
opinion about how dates should look, which also makes it trivial to test.

> **The export deliberately mirrors the screen**, blank spanning cells and all, so what you
> open in Excel looks like what you were just reading. A "tidier" CSV — one row per expense —
> would be a different feature; you already have that under Settings → Export CSV.

---

## ✅ What you learned

- A **pivot table** turns one field into rows and another into columns; `buildExpenseGrid`
  builds one from a flat expense list.
- The heavy lifting lives in a **pure function** returning plain data, so the component only
  draws — and the logic could be tested without a browser.
- **Accumulate into lists, then sum once** with `sumMoney`, so row totals, daily totals and
  the grand total all agree.
- Show a unit only when every contributing expense agrees on it — **say nothing rather than
  something wrong**.
- Only dates that have expenses become columns, and `yyyy-MM-dd` storage means sorting them
  is plain text sorting.
- Period navigation stores an **anchor date** and derives the range from it, always returning
  new state objects.

➡️ **Next:** [Guide 14: Drill-down & skipping analysis](./14-drilldown-and-skip-analysis.md)
— clicking a total to find the expenses behind it.
