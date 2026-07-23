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
  byTime(filter: AnalyticsFilter, granularity: TimeGranularity): Promise<TimeBucket[]>;
}
```

Each method answers a chart-shaped question: *what are the totals?*, *broken down by
category?*, *by payment method?*, *over time?*. The UI just asks; the repository does the
math.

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

### Filling gaps in a trend line

For time-based charts, there's a subtle need: if you spent nothing on Tuesday, the trend
line should still show Tuesday as **$0**, not skip it. The `bucketize` / `gapFillKeys`
methods generate a key for *every* day (or week/month) in the range — even empty ones —
using date-fns helpers. That's why the "last 30 days" line is smooth and continuous rather
than jumping over quiet days.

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
}
```

Simple: a label, a number, and an optional color. The chart handles axes, gridlines, bar
rounding, and hover tooltips for you.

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

The Analytics screen has a filter bar at the top: a date range, category and payment
filters, and a "granularity" toggle (day / week / month / year). Change any of them and
*every* chart updates together. How?

The page holds the filter as a single piece of state (`AnalyticsPage.tsx`):

```ts
const [filterState, setFilterState] = useState<AnalyticsFilterState>(createDefaultFilterState);
const filter = useMemo(() => toAnalyticsFilter(filterState), [filterState]);

const totalsQuery     = useAnalyticsTotals(filter);
const byCategoryQuery = useAnalyticsByCategory(filter);
const byPaymentQuery  = useAnalyticsByPaymentMethod(filter);
const byTimeQuery     = useAnalyticsByTime(filter, filterState.granularity);
```

Here's the elegant part. All four queries receive the *same* `filter`. And remember from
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

---

## ✅ What you learned

- Charts need **aggregated** numbers, and that grouping/summing happens inside the
  **`AnalyticsRepository`** — the UI asks chart-shaped questions and gets back totals by ID.
- Money is summed carefully via **`sumMoney`** (in whole cents) to avoid floating-point
  errors, and trend charts **gap-fill** empty periods so lines stay continuous.
- Chart components in **`src/charts/`** are **generic** — they take simple `{ label, value }`
  data — and the *page* adds names/colors before handing data over.
- The **Analytics filter** is one piece of state fed to all queries; because the filter is
  part of each **query key**, changing it re-runs every query and updates all charts at once.

➡️ **Next:** [Guide 11: Glossary](./11-glossary.md) — a quick reference for every term used
across these guides.
