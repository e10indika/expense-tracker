# Analytics & Drill-down

How raw expense rows become the numbers, charts and pivots you see on the Dashboard,
Analytics and Item Grid screens — and how clicking one of those takes you back down to the
individual expenses behind it.

The pipeline has four stages:

```mermaid
flowchart LR
    F["Screen filter state<br/>(filterState / gridFilterState)"] --> R["AnalyticsRepository<br/>load + group + bucket"]
    R --> H["TanStack Query hooks<br/>(useAnalytics*, useDashboardStats)"]
    H --> V["View mapping<br/>join names/colors → chart data"]
    V --> D["Drill-down<br/>DrilldownSelection → listExpenses"]
```

---

## 1. Filter state → repository filter

Each screen owns a plain state object and a **pure** function that derives the repository
filter from it. Nothing fetches until that derived value changes.

| Screen | State | Derivation |
| --- | --- | --- |
| Analytics | `AnalyticsFilterState` (`preset`, `customFrom/To`, `categoryIds`, `paymentMethodIds`, `stores`, `granularity`) | `resolveRange()` → `{from,to}`, `toAnalyticsFilter()` → `AnalyticsFilter` |
| Item Grid | `GridFilterState` (`period`, `anchor`, `customFrom/To`) | `resolveGridRange()` → `{from,to}` |
| Expenses list | `ExpenseListState` (filters + sort + page) | `buildExpenseQuery()` → `ExpenseQuery` |

Empty selections are normalised to `undefined` rather than empty arrays, so
`{ categoryIds: [] }` never reaches the repository as a filter that matches nothing:

```ts
export const toAnalyticsFilter = (state: AnalyticsFilterState): AnalyticsFilter => {
  const range = resolveRange(state);
  return {
    from: range.from,
    to: range.to,
    categoryIds: state.categoryIds.length > 0 ? state.categoryIds : undefined,
    paymentMethodIds: state.paymentMethodIds.length > 0 ? state.paymentMethodIds : undefined,
    stores: state.stores.length > 0 ? state.stores : undefined,
  };
};
```

`AnalyticsFilter` also carries `includeSkipped` — but that one isn't derived from screen state.
Each page reads it from the global `includeExcludedInAnalysis` setting and merges it into the
filter object itself (`{ ...toAnalyticsFilter(filterState), includeSkipped }`), so a change to
the setting produces a new filter identity and busts the query cache exactly like any other
filter change, with no manual invalidation needed. The Item Grid does the same with the setting
directly, since it builds its pivot from `buildExpenseGrid()` rather than the repository.

The grid's period navigation is also pure state math (`gridFilterState.ts`):
`shiftGridPeriod` moves the anchor by a week or a month, or slides a custom range by its own
length; `resetGridPeriod` snaps back to today.

Store options are not a table — `ExpenseRepository.suggestValues()` returns the distinct,
sorted `items` and `stores` actually present in the data, and the same call feeds both the
Analytics store filter and the form's autocompletes.

---

## 2. Loading and grouping (`DexieAnalyticsRepository`)

Every filtered read funnels through one private method, which is what guarantees the
skip-from-analysis rule (and its admin override) is applied exactly once:

```ts
private async load(filter: AnalyticsFilter): Promise<Expense[]> {
  const rows = await this.loadByDateRange(filter.from, filter.to);
  return rows.filter(
    (e) => (filter.includeSkipped === true || isIncludedInAnalysis(e)) && this.matchesFilter(e, filter),
  );
}
```

`getDashboardStats(includeSkipped)` takes the same override as a plain argument instead, since
it has no filter object — `useDashboardStats()` reads it from settings and folds it into the
query key (`queryKeys.dashboard.stats(includeSkipped)`) for the same cache-busts-itself effect.

- `loadByDateRange` uses the `date` index (`between` / `aboveOrEqual` / `belowOrEqual`), so
  IndexedDB does the range narrowing.
- `matchesFilter` then applies category, payment-method and store constraints in memory,
  because those fields are not indexed. Store matching trims whitespace and requires an
  exact match against the selected values.

On top of `load()` sit the grouping methods — `groupByCategory`, `groupByPaymentMethod`,
`groupByItem` — which all follow the same shape: bucket amounts into a `Map`, sum each
bucket with `sumMoney`, count rows, then sort by total descending. `byItem(filter, limit)`
slices the sorted result, which is how "Top 12 items" is produced.

`getDashboardStats()` is the one method that reads the whole table once and derives
everything from it (today/week/month/year totals, the monthly average, the largest expense,
top category, most-used payment method, top five categories, and the 30-day daily series).
It filters with `isIncludedInAnalysis` up front for the aggregates but keeps the unfiltered
array for `recent`, so the Recent list stays a faithful record view.

Every `Totals` value (`{ total, count, oneTimeTotal }`) carries `oneTimeTotal` alongside the
blended `total` — `sumTotals()` computes it by summing only the rows flagged `isOneTime`. It is
a subset of `total`, never subtracted from it, which is what lets the UI show "$X (incl. $Y
one-time)" without a second query.

All returns are IDs and numbers. Names, colors and icons are joined in the page via
`useCategoryMap()` / `usePaymentMethodMap()` — the repository never touches presentation.

### Money math

`src/utils/money.ts` sums in whole minor units and divides back, so `0.1 + 0.2` can't drift:

```ts
export const sumMoney = (values: number[], precision = 2): number => {
  const factor = 10 ** precision;
  const totalMinor = values.reduce(
    (acc, v) => acc + Math.round(roundMoney(v, precision) * factor),
    0,
  );
  return totalMinor / factor;
};
```

Quantities use the same helpers with `precision = 3`, since units like `0.125 kg` are
legitimate.

---

## 3. Time bucketing (`src/utils/timeBuckets.ts`)

One module owns every "group by day/week/month/year" decision, and it is shared by the
repository (`byTime`), the Analytics page, the Dashboard and the drill-down dialog.

| Helper | Purpose |
| --- | --- |
| `periodStartOf(date, g)` | start of the containing day / ISO week / month / year |
| `nextPeriod(date, g)` | step one period forward |
| `bucketKeyOf(date, g)` / `bucketKeyOfISO(iso, g)` | the canonical key for a period |
| `periodRangeOf(key, g)` | inverse of `bucketKeyOf` — the `{from,to}` a key covers |
| `bucketLabel(key, g)` | display label for an axis tick |
| `bucketKeys(from, to, g)` | every key in the range, including empty ones |
| `bucketize(rows, g, from, to, valueOf, precision)` | gap-filled `TimeBucket[]` |
| `cumulate(buckets, precision)` | running totals across a bucketed series |
| `granularityForSpan(from, to)` | pick a readable granularity for a range |

**Key formats** — chosen so keys sort lexicographically and round-trip losslessly:

| Granularity | Key | Example |
| --- | --- | --- |
| `day` | `yyyy-MM-dd` | `2026-07-30` |
| `week` | `yyyy-MM-dd` of the ISO-week Monday | `2026-07-27` |
| `month` | `yyyy-MM` | `2026-07` |
| `year` | `yyyy` | `2026` |

**Gap filling.** `bucketize` groups rows by key, then maps over `bucketKeys(from, to, g)` —
not over the keys it found. Periods with no expenses come back as `{ total: 0, count: 0 }`,
which is why trend lines stay continuous instead of jumping over quiet days.

**A bounded series.** `bucketKeys` caps how many buckets it will emit (400 day, 220 week,
120 month, 60 year) and drops from the front once the cap is hit, so a pathological range
yields the most recent window rather than an unbounded array.

**`valueOf` makes it metric-agnostic.** The caller picks what is summed, which is how the
drill-down's Amount/Qty toggle reuses the same bucketing:

```ts
bucketize(
  rows, granularity, from, to,
  activeMetric === 'amount' ? (e) => e.amount : (e) => e.qty ?? 0,
  activeMetric === 'amount' ? 2 : QTY_PRECISION,
);
```

**`cumulate` accumulates through `sumMoney`**, so the last cumulative bucket equals the
plain sum of the range exactly.

**`granularityForSpan`** maps a span to a granularity (≤62 days → day, ≤400 → week,
≤1500 → month, else year). The drill-down uses it so a one-week selection charts by day
while a two-year selection charts by month, with no user control needed.

---

## 4. Charts: generic in, selection out

`src/charts/` components take plain data and an optional `onSelect`, and know nothing about
expenses:

```ts
export interface BarDatum { label: string; value: number; color?: string; id?: string }
export interface PieDatum { id: string; label: string; value: number; color: string }
export interface TimeSeriesDatum { label: string; value: number; id?: string }
```

`id` is the stable identity of the thing drawn — a category id, an item name, a bucket key —
and it is what comes back through `onSelect`. Two Recharts details worth knowing:

- `Pie` and `Bar` report the **index** of the clicked element, so the components look the
  datum up in their own `data` array before calling back.
- `LineChart`/`AreaChart` report the active category through the **chart state**, not the
  datum, so `TimeSeriesChart` reads `state.activeTooltipIndex`.

`CategoryPieChart` also makes its legend rows real buttons, which gives keyboard users a way
to trigger the same drill-down as clicking a slice. When `onSelect` is omitted (the Dashboard
charts), the same components render as plain, non-interactive visuals.

---

## 5. Drill-down

### The selection model (`src/features/drilldown/selection.ts`)

```ts
export type DrilldownSelection =
  | { kind: 'category'; label: string; categoryId: ID }
  | { kind: 'paymentMethod'; label: string; paymentMethodId: ID }
  | { kind: 'item'; label: string; item: string }
  | { kind: 'period'; label: string; periodKey: string; granularity: TimeGranularity };
```

A discriminated union keeps every call site honest: each `kind` carries exactly the data
needed to resolve it, and `matchesSelection` is a single `switch` with no fallthrough.

`selectionRange` handles the one asymmetry: a **period** selection narrows the range to the
clicked bucket (intersected with the host range so it can never widen it), while the other
kinds span the host view's whole range.

```ts
if (selection.kind !== 'period') return base;
const period = periodRangeOf(selection.periodKey, selection.granularity);
return {
  from: period.from > base.from ? period.from : base.from,
  to: period.to < base.to ? period.to : base.to,
};
```

Because dates are ISO strings, those comparisons are plain string comparisons.

### The dialog

`DrilldownDialog` takes the host screen's `AnalyticsFilter`, its `range`, and the selection.
It then:

1. Fetches the raw rows **once** with `useAnalyticsExpenses(filter, open)` —
   `listExpenses`, gated by `enabled: open` so a closed dialog costs nothing. The query key
   includes the filter, so reopening on the same filter is a cache hit.
2. Narrows them client-side with `matchesSelection`, sorted newest first.
3. Derives everything else from that one array: stats, a per-period series, a cumulative
   series, and the row list. No extra round trips per chart.

Two small details in the implementation are deliberate:

- **The selection is retained while the dialog fades out.** `shown` mirrors the last
  non-null selection so the content doesn't blank mid-animation when `selection` is cleared.
- **The Qty toggle is derived, not just stored.** `activeMetric` falls back to `amount`
  whenever the current rows carry no quantity, so switching selections can't leave you
  staring at an empty quantity chart.

Rows in the list open the standard expense details dialog through `useExpenseDialog()`,
which closes the loop from aggregate back to record.

---

## 6. The Item Grid pivot (`src/features/grid/buildExpenseGrid.ts`)

`buildExpenseGrid(expenses, precision)` turns a flat list into an items × dates matrix:

```ts
export interface GridCell { qty?: number; unit?: string; amount: number }
export interface GridRow  { item: string; cells: Record<string, GridCell>; total: number }
export interface ExpenseGrid {
  dates: string[];
  rows: GridRow[];
  dailyTotals: Record<string, number>;
  grandTotal: number;
}
```

How it works, and why:

- **One pass to accumulate.** Each `(item, date)` pair collects its amounts, quantities and
  the set of units seen. Items are keyed by trimmed name, with `'Unknown'` as the fallback
  for a blank one — the same normalisation `groupByItem` and `matchesSelection` use, which is
  what lets a grid row drill down correctly.
- **Columns are observed, not generated.** Only dates that actually have expenses become
  columns, so a month with ten shopping trips is ten columns wide, not thirty.
- **A cell shows a unit only when it is unambiguous** (`units.size === 1`). Mixing `kg` and
  `pack` in one cell shows the summed quantity with no unit rather than a wrong one.
- **Precision comes from settings.** The page passes `settings.decimalPrecision` so money
  rounds the way the rest of the app displays it.
- **Totals are computed, not accumulated.** Row totals sum the row's cells, daily totals sum
  each column's cells, and the grand total sums the row totals — all through `sumMoney`, so
  the corner figure equals both the row-wise and column-wise sums.

`exportGridCsv.ts` mirrors the on-screen layout exactly: a date row where each label spans
its Qty/Price pair, a `Qty`/`Price` sub-header row, one row per item, then the Daily Total
footer.

---

## 7. Caching

Query keys (`src/lib/queryKeys.ts`) embed the filter, so each distinct filter is its own
cache entry:

```ts
analytics: {
  all: ['analytics'],
  totals:  (filter) => ['analytics', 'totals', filter ?? null],
  byCategory: (filter) => ['analytics', 'byCategory', filter ?? null],
  byPaymentMethod: (filter) => ['analytics', 'byPaymentMethod', filter ?? null],
  byItem: (filter, limit) => ['analytics', 'byItem', filter ?? null, limit ?? null],
  byTime: (filter, granularity) => ['analytics', 'byTime', filter ?? null, granularity ?? null],
  expenses: (filter) => ['analytics', 'expenses', filter ?? null],
}
```

Every analytics hook sets `placeholderData: (previous) => previous`, so changing a filter
keeps the previous chart on screen while the new data loads. Expense mutations invalidate
the `['analytics']`, `['dashboard']` and `['expenses']` roots, which refreshes every chart
below them in one line.

---

## 8. Extending it

| Goal | Where to change |
| --- | --- |
| A new breakdown (e.g. by store) | add a `byStore` method to `AnalyticsRepository` + its Dexie implementation, a hook in `useAnalytics.ts`, a key in `queryKeys.ts`, and a `ChartCard` on the page |
| A new drill-down dimension | add a variant to `DrilldownSelection`, extend `matchesSelection` (the `switch` will fail to compile until you do), and pass `onSelect` from the chart |
| A different metric in a chart | pass a different `valueOf` to `bucketize`; no repository change needed |
| Faster store/analysis filtering | index the field in `storage/db.ts` — this needs a `this.version(...)` bump |
| Server-side aggregation | implement `AnalyticsRepository` against your API; the whole UI is already decoupled from how the numbers are produced |
