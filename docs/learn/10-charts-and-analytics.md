# 10. Charts & Analytics 🟡

The Dashboard and Analytics screens turn your raw expenses into pictures — pie charts, bar
charts, trend lines. This guide explains how a list of expenses becomes a chart, in two
stages:

1. **Aggregation** — grouping and summing the numbers (done behind the repository).
2. **Drawing** — feeding those numbers to reusable chart components.

Then we'll see how the Analytics filter updates every chart at once.

---

## Stage 1: Aggregation — turning many expenses into a few numbers

A chart doesn't want 500 individual expenses; it wants a handful of totals: "Food: $320,
Rent: $1200, Transport: $90." Turning many rows into grouped totals is called
**aggregation**.

Crucially, this happens **inside the repository layer**, not in the UI. Remember the
librarian idea from [Guide 5](./05-the-data-layer.md)? There's a dedicated librarian just
for analytics: the `AnalyticsRepository`. Its contract
(`src/repositories/AnalyticsRepository.ts`):

```ts
export interface AnalyticsRepository {
  getDashboardStats(): Promise<DashboardStats>;
  totals(filter: AnalyticsFilter): Promise<Totals>;
  byCategory(filter: AnalyticsFilter): Promise<CategoryTotal[]>;
  byPaymentMethod(filter: AnalyticsFilter): Promise<PaymentMethodTotal[]>;
  byItem(filter: AnalyticsFilter, limit?: number): Promise<ItemTotal[]>;
  byTime(filter: AnalyticsFilter, granularity: TimeGranularity): Promise<TimeBucket[]>;
  listExpenses(filter: AnalyticsFilter): Promise<Expense[]>;
}
```

Each method answers a chart-shaped question: *what are the totals?*, *broken down by
category?*, *by payment method?*, *by item?*, *over time?*. The UI just asks; the repository
does the math.

`byItem(filter, limit)` is what powers the "Top 12 items" chart — it groups by item name and
the caller says how many to keep. `listExpenses` is the odd one out: it returns *raw rows*
rather than totals, and exists for the drill-down dialog
([Guide 14](./14-drilldown-and-skip-analysis.md)).

`AnalyticsFilter` is the same object for every method — `{ from, to, categoryIds,
paymentMethodIds, stores }` — which is exactly why one filter bar can drive every chart.

> **One place enforces the skip rule.** Every filtered method above goes through a private
> `load()` that drops expenses marked "skip analysis" before any grouping happens. Written
> once, applied everywhere — see [Guide 14](./14-drilldown-and-skip-analysis.md).

### Grouping by category

Here's the real grouping logic from `DexieAnalyticsRepository.ts` (trimmed):

```ts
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
    result.push({ categoryId, total: sumMoney(values), count: counts.get(categoryId) ?? 0 });
  }
  return result.sort((a, b) => b.total - a.total);
}
```

Reading this:

- It walks through every expense and buckets the amounts by `categoryId` using a **Map** (a
  key → value lookup — here, category ID → list of amounts).
- For each category it computes a `total` (using `sumMoney`, see below) and a `count`.
- Finally it **sorts** biggest-total-first, so the pie/bar charts show the largest slices
  first.

Notice it produces `CategoryTotal` objects that contain the `categoryId`, not the category
*name* or *color*. Keeping the repository focused on numbers (IDs and totals) — and letting
the UI look up names/colors — keeps the layers cleanly separated.

### Careful money math

Summing money in JavaScript is a classic trap: `0.1 + 0.2` famously equals
`0.30000000000004`, not `0.3`, because computers store decimals in binary. The app avoids
this with `sumMoney` (`src/utils/money.ts`), which sums in whole "minor units" (cents):

```ts
export const sumMoney = (values: number[], precision = 2): number => {
  const factor = 10 ** precision;                        // 100 for 2 decimals
  const totalMinor = values.reduce((acc, v) => acc + Math.round(roundMoney(v, precision) * factor), 0);
  return totalMinor / factor;
};
```

By converting `$4.50` to `450` cents, adding whole numbers, then dividing back, it dodges
the floating-point error. This is why your totals always look right.

### The dashboard's all-in-one stats

The Dashboard needs many numbers at once (today's total, this week's, largest expense, top
category, a 30-day trend…). Rather than making a dozen separate requests, one method,
`getDashboardStats()`, computes them all in a single pass and returns a `DashboardStats`
object. The dashboard fetches it with a single query:

```ts
export function useDashboardStats(): UseQueryResult<DashboardStats> {
  const { analytics } = useRepositories();
  return useQuery({
    queryKey: queryKeys.dashboard.stats,
    queryFn: () => analytics.getDashboardStats(),
  });
}
```

### Time bucketing: `src/utils/timeBuckets.ts`

Grouping by day / week / month / year is needed in *four* places — the repository's
`byTime`, the Analytics page, the Dashboard and the drill-down dialog — so it lives in one
pure helper module rather than inside any of them.

Each period gets a **bucket key**, chosen so keys sort correctly as plain text:

| Granularity | Key | Example |
|-------------|-----|---------|
| `day` | `yyyy-MM-dd` | `2026-07-30` |
| `week` | the ISO-week Monday, as `yyyy-MM-dd` | `2026-07-27` |
| `month` | `yyyy-MM` | `2026-07` |
| `year` | `yyyy` | `2026` |

**Filling gaps.** If you spent nothing on Tuesday, the trend line should still show Tuesday
as **$0**, not skip it. So `bucketize` doesn't map over the keys it *found* — it maps over
`bucketKeys(from, to, granularity)`, which generates a key for *every* period in the range:

```ts
return bucketKeys(from, to, granularity).map((key) => ({
  key,
  total: sumMoney(values.get(key) ?? [], precision),
  count: counts.get(key) ?? 0,
}));
```

That `?? []` is where an empty day quietly becomes `$0`, which is why the "last 30 days"
line is smooth and continuous.

**Bucketing any number, not just money.** `bucketize` takes a `valueOf` function saying
what to sum. Pass `(e) => e.amount` and you get spend; pass `(e) => e.qty ?? 0` and you get
quantities from the same code. The drill-down's Amount/Qty toggle is exactly that.

**Running totals.** `cumulate(buckets)` walks a bucketed series adding each total to the
last, which is what draws the "Cumulative spend" charts. It accumulates through `sumMoney`
too, so the final cumulative value equals the plain sum of the range to the cent.

**Picking a granularity automatically.** `granularityForSpan(from, to)` maps a range to a
sensible grouping — up to ~2 months by day, up to ~13 months by week, then month, then year.
The Analytics page lets *you* choose; the drill-down uses this instead, so a one-week
selection charts by day and a two-year selection charts by month with no extra control.

**A safety cap.** `bucketKeys` refuses to build an unbounded series (400 daily buckets, 220
weekly, 120 monthly, 60 yearly), dropping the oldest keys once the cap is hit. A range of
"year 1900 to today" therefore renders the most recent window instead of hanging the browser.

---

## Stage 2: Drawing — the reusable chart components

The actual charts live in `src/charts/`. There are three chart types plus two helpers, all
built on **Recharts** ([Guide 2](./02-the-tech-stack.md)):

| File | Chart |
|------|-------|
| `CategoryPieChart.tsx` | Donut/pie chart with a legend |
| `BreakdownBarChart.tsx` | Bar chart (horizontal or vertical) |
| `TimeSeriesChart.tsx` | Line or area chart over time |
| `ChartCard.tsx` | A card frame with title, subtitle, and empty-state |
| `ChartTooltip.tsx` | The little popup shown when you hover a data point |
| `palette.ts` | A set of nice colors for series that don't have their own |

These are **reusable and generic**: they don't know anything about expenses. They just take
an array of `{ label, value }` and draw it. That means the same `BreakdownBarChart` draws
"top categories" on the Dashboard *and* "totals by payment method" on Analytics.

Here's the shape a bar chart expects (`BreakdownBarChart.tsx`):

```ts
export interface BarDatum {
  label: string;
  value: number;
  color?: string;
  // Stable identity of what the bar represents, passed back by onSelect.
  id?: string;
}
```

Simple: a label, a number, an optional color, and an optional `id`. The chart handles axes,
gridlines, bar rounding, and hover tooltips for you.

The `id` is what makes charts **clickable**. Every chart takes an optional `onSelect`
callback and hands back the datum you gave it — so the chart never needs to know that an
`id` is a category ID, an item name or a month key. Pass `onSelect` and the chart becomes
interactive; leave it out (as the Dashboard does) and the same component renders a plain
visual. [Guide 14](./14-drilldown-and-skip-analysis.md) picks up that thread.

### From repository data to chart data

The page is the translator between the two stages. On the Dashboard
(`DashboardPage.tsx`), the aggregated `CategoryTotal[]` is turned into `BarDatum[]` by
looking up each category's name and color:

```ts
const topCategoryBars = useMemo<BarDatum[]>(() => {
  if (!stats) return [];
  return stats.topCategories.map((entry) => {
    const category = categoryMap.get(entry.categoryId);
    return { label: category?.name ?? 'Unknown', value: entry.total, color: category?.color };
  });
}, [stats, categoryMap]);
```

- `stats.topCategories` is the repository's output (IDs + totals).
- `categoryMap.get(entry.categoryId)` looks up the full category (name, color) — this is
  where the UI adds the human-friendly bits the repository deliberately left out.
- The result is a clean `BarDatum[]` ready for the chart.

Then it's just:

```tsx
<ChartCard title="Top categories" subtitle="This month" isEmpty={topCategoryBars.length === 0}>
  <BreakdownBarChart data={topCategoryBars} formatValue={formatValue} layout="vertical" />
</ChartCard>
```

`ChartCard` provides the titled card and shows a tidy "No data" message when the chart is
empty. `formatValue` is the currency formatter (from `useCurrencyFormatter()`) so axis
labels and tooltips show "$320.00" in your chosen currency.

```mermaid
flowchart LR
    DB[(Expenses in IndexedDB)] --> AGG["AnalyticsRepository<br/>group + sum → totals by ID"]
    AGG --> HOOK["useAnalytics / useDashboardStats<br/>(TanStack Query)"]
    HOOK --> MAP["Page: add names + colors<br/>→ BarDatum / PieDatum"]
    MAP --> CHART["Recharts component<br/>(bar / pie / line)"]
```

---

## The Analytics filter: one control, all charts

The Analytics screen has a filter bar at the top: a date range, category / payment method /
store filters, and a "granularity" toggle (day / week / month / year). Change any of them and
*every* chart updates together. How?

The page holds the filter as a single piece of state (`AnalyticsPage.tsx`):

```ts
const [filterState, setFilterState] = useState<AnalyticsFilterState>(createDefaultFilterState);
const filter = useMemo(() => toAnalyticsFilter(filterState), [filterState]);

const totalsQuery     = useAnalyticsTotals(filter);
const byCategoryQuery = useAnalyticsByCategory(filter);
const byPaymentQuery  = useAnalyticsByPaymentMethod(filter);
const byItemQuery     = useAnalyticsByItem(filter, TOP_ITEM_LIMIT);
const byTimeQuery     = useAnalyticsByTime(filter, granularity);
const byMonthQuery    = useAnalyticsByTime(filter, 'month');
```

Here's the elegant part. All six queries receive the *same* `filter`. And remember from
[Guide 6](./06-state-and-data-fetching.md) that a query's **key includes its inputs**. Look
at `useAnalyticsByCategory` (`src/features/analytics/hooks/useAnalytics.ts`):

```ts
return useQuery({
  queryKey: queryKeys.analytics.byCategory(filter),   // filter is part of the key!
  queryFn: () => analytics.byCategory(filter),
  placeholderData: (previous) => previous,
});
```

So when you change the filter:
1. `filterState` changes → `filter` is recomputed.
2. Every query now has a *new* key (because `filter` changed).
3. TanStack Query sees new keys, re-runs each `queryFn` with the new filter, and the charts
   re-draw with the new data — all automatically.

The `AnalyticsFilterBar` component (`src/features/analytics/components/AnalyticsFilterBar.tsx`)
is purely presentational: it shows the controls and calls `onChange` with the updated
filter. It doesn't fetch anything itself — it just changes the state that all the queries
depend on. That's the same "change the state, let Query react" pattern from the expense flow
in [Guide 8](./08-feature-walkthrough-adding-an-expense.md).

> `placeholderData: (previous) => previous` keeps the old chart visible while the new data
> loads, so the charts smoothly update instead of blinking empty.

### One filter component, three filters

Categories, payment methods and stores all needed the same control: a dropdown with
checkboxes, a chip summary of what's chosen, and a "Select all" row. Rather than write it
three times, there's one `MultiSelectFilter` component
(`src/features/analytics/components/MultiSelectFilter.tsx`) that takes a plain list of
options:

```ts
export interface MultiSelectOption {
  value: string;
  label: string;
  icon?: string;
  color?: string;
}
```

The page maps each data source into that shape — categories and payment methods from their
own queries, and stores from `useExpenseSuggestions()`:

```ts
const storeOptions = useMemo<MultiSelectOption[]>(
  () => (suggestions?.stores ?? []).map((store) => ({ value: store, label: store })),
  [suggestions],
);
```

One implementation detail is worth a look. "Select all" has to live *inside* the same
dropdown as the real options, but it isn't a real option — so it uses a **sentinel** value
that can never collide with a real one, and is intercepted before the selection is committed:

```ts
const SELECT_ALL = '__select_all__';

if (selected.includes(SELECT_ALL)) {
  onChange(allSelected ? [] : options.map((option) => option.value));
  return;                       // the sentinel itself never reaches the filter
}
```

This is the same instinct as `AppIcon` from [Guide 9](./09-theming-and-ui-building-blocks.md):
notice a repeated pattern, extract it once, and let the callers supply the data.

---

## ✅ What you learned

- Charts need **aggregated** numbers, and that grouping/summing happens inside the
  **`AnalyticsRepository`** — the UI asks chart-shaped questions and gets back totals by ID.
- Money is summed carefully via **`sumMoney`** (in whole cents) to avoid floating-point
  errors.
- **`src/utils/timeBuckets.ts`** owns all day/week/month/year grouping: canonical **bucket
  keys**, **gap filling** so quiet periods show as zero, `cumulate` for running totals, and
  `granularityForSpan` for picking a grouping automatically.
- Chart components in **`src/charts/`** are **generic** — they take simple
  `{ id, label, value }` data plus an optional `onSelect` — and the *page* adds names/colors
  before handing data over.
- The **Analytics filter** is one piece of state fed to all queries; because the filter is
  part of each **query key**, changing it re-runs every query and updates all charts at once.
  One reusable **`MultiSelectFilter`** serves the category, payment-method and store filters.

➡️ **Next:** [Guide 11: Glossary](./11-glossary.md) — a quick reference for every term used
across these guides. (Or jump ahead to [Guide 13](./13-the-item-grid.md) and
[Guide 14](./14-drilldown-and-skip-analysis.md), which build straight on this one.)
