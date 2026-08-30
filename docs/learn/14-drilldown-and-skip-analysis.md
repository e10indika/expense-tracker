# 14. Drill-down & Skipping Analysis 🟡

Two features share this guide because they're two halves of the same idea: **being able to
trust a number.**

- **Drill-down** — click any total and see the individual expenses that produced it.
- **Skip from analysis** — keep a transaction on the record without letting it distort your
  totals.

Both build on [Guide 10](./10-charts-and-analytics.md).

---

# Part 1: Drill-down

## The problem

Your Analytics screen says you spent **$412 on Groceries** this month. Useful — but the
immediate next thought is always *"…on what?"* Without an answer, a chart is a dead end: it
tells you a number and gives you nowhere to go.

Drilling down means going from the summary back to the records. The design question is: how
do you describe "the thing the user clicked" in a way that works for a pie slice, a bar, a
point on a line **and** a row in the Item Grid?

## Describing a click: a discriminated union

Here's the answer, and it's the whole design in eight lines
(`src/features/drilldown/selection.ts`):

```ts
export type DrilldownSelection =
  | { kind: 'category';      label: string; categoryId: ID }
  | { kind: 'paymentMethod'; label: string; paymentMethodId: ID }
  | { kind: 'item';          label: string; item: string }
  | { kind: 'period';        label: string; periodKey: string; granularity: TimeGranularity };
```

> **Union type** (`A | B`) means "either an A or a B". A **discriminated union** adds a shared
> field — here `kind` — whose value tells you which one you have.

Read it as four sentences: a selection is *either* a category (and then it has a
`categoryId`), *or* a payment method, *or* an item name, *or* a time period (and then it has
a bucket key and a granularity).

Why not one flexible shape, like `{ type: string; value?: string; extra?: string }`? Because
then nothing stops you creating `{ type: 'period' }` with no `periodKey`, and every piece of
code reading it has to defend against nonsense. With a union, an invalid combination **won't
compile**.

The real payoff shows up in the function that decides whether an expense belongs to a
selection:

```ts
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
```

Inside `case 'category'`, TypeScript *knows* `selection.categoryId` exists — and would reject
`selection.periodKey`. This is called **narrowing**, and it's the single most useful thing
TypeScript does for you. Better still: add a fifth `kind` later and this function stops
compiling until you handle it. The compiler becomes your to-do list.

Notice the `item` case repeats `expense.item?.trim() || 'Unknown'` — exactly the normalisation
`buildExpenseGrid` and `groupByItem` use. That consistency is what makes clicking an
"Unknown" grid row actually find the blank-named expenses.

## One asymmetry: what date range applies?

Clicking "Groceries" should show groceries across whatever range you're already viewing.
Clicking the **March** bar should show only March. One kind narrows the range; the others
don't:

```ts
export const selectionRange = (
  selection: DrilldownSelection,
  base: { from: string; to: string },
): { from: string; to: string } => {
  if (selection.kind !== 'period') return base;
  const period = periodRangeOf(selection.periodKey, selection.granularity);
  return {
    from: period.from > base.from ? period.from : base.from,
    to:   period.to   < base.to   ? period.to   : base.to,
  };
};
```

`periodRangeOf` is the inverse of the bucket key from
[Guide 10](./10-charts-and-analytics.md): give it `'2026-03'` and `'month'`, get back
`{ from: '2026-03-01', to: '2026-03-31' }`.

Then it takes the **intersection** with the range you were viewing — the later `from`, the
earlier `to` — so a drill-down can only ever narrow, never widen. If you were looking at
"last 30 days" and clicked a monthly bar, you see the overlap, not the whole month you never
asked about.

And once again, because dates are `yyyy-MM-dd` strings, `period.from > base.from` is just
string comparison. No parsing, no time zones.

## Making a chart clickable

The charts stay completely generic. Each accepts an optional `onSelect` and hands back the
datum it was given:

```tsx
<CategoryPieChart
  data={categoryPie}
  formatValue={formatValue}
  onSelect={(datum) =>
    setSelection({ kind: 'category', label: datum.label, categoryId: datum.id })
  }
/>
```

The chart doesn't know what a category is. It knows each slice has an `id`, and that when
clicked it should pass that slice back. The **page** decides the `id` means a category. Leave
`onSelect` off — as the Dashboard does — and the same component renders a plain, static
visual.

Two wrinkles inside the chart components, both worth knowing if you ever wire up Recharts:

- `Pie` and `Bar` report the **index** of what you clicked, not the datum, so the components
  look it up in their own array first:
  ```ts
  onClick={(_datum, index: number) => {
    const entry = data[index];
    if (entry && onSelect) onSelect(entry);
  }}
  ```
- Line and area charts report through the **chart's state** instead, so `TimeSeriesChart`
  reads `state.activeTooltipIndex`.

`CategoryPieChart` also makes each legend row a real `ButtonBase` with an `aria-label`. Tiny
pie slices are hard to hit with a mouse and impossible to reach with a keyboard — the legend
gives everyone the same door.

## Inside the dialog

`DrilldownDialog` receives the host screen's filter, its range, and the selection. Then it
does something you might not expect: **one fetch, everything derived.**

```ts
const { data, isLoading, isError, error, refetch } = useAnalyticsExpenses(filter, open);

const rows = useMemo(() => {
  if (!active) return [];
  return (data ?? []).filter((expense) => matchesSelection(expense, active)).sort(byDateDesc);
}, [data, active]);
```

`useAnalyticsExpenses` calls `listExpenses` — the one analytics method that returns *raw
rows* instead of totals. From that single array the dialog computes its stats, its per-period
chart, its cumulative chart and its expense list. No extra query per chart.

The second argument is `open`, which becomes `enabled` on the query
([Guide 6](./06-state-and-data-fetching.md)): a closed dialog fetches nothing at all. And
because the query key includes the filter, reopening on the same filter is an instant cache
hit.

### Two small touches worth stealing

**Keeping the content while the dialog fades out.** When you close the dialog, `selection`
becomes `null` — but the dialog is still visible for a few hundred milliseconds of animation.
Without care you'd watch the content vanish before the box does:

```ts
// Retained so the content doesn't blank out while the dialog fades away.
const [shown, setShown] = useState<DrilldownSelection | null>(selection);
if (selection !== null && selection !== shown) setShown(selection);
const active = selection ?? shown;
```

`shown` remembers the last real selection, and `active` falls back to it. A three-line fix
for a class of bug you only notice once you look for it.

**A toggle that can't strand you.** The dialog offers an **Amount / Qty** switch, but only
some expenses record a quantity. So the active metric is *derived*, not merely stored:

```ts
const hasQty = useMemo(
  () => rows.some((expense) => typeof expense.qty === 'number' && Number.isFinite(expense.qty)),
  [rows],
);
const activeMetric: Metric = metric === 'qty' && !hasQty ? 'amount' : metric;
```

If you switch to Qty on bananas and then drill into coffee, you don't get an empty chart —
the metric quietly falls back. The toggle button isn't even rendered when nothing has a
quantity.

Because `bucketize` takes a `valueOf` function, the *same* bucketing serves both metrics:

```ts
bucketize(
  rows, granularity, chartRange.from, chartRange.to,
  activeMetric === 'amount' ? (e) => e.amount : (e) => e.qty ?? 0,
  activeMetric === 'amount' ? 2 : QTY_PRECISION,   // 2 for money, 3 for quantities
);
```

Finally, rows in the list open the ordinary expense details dialog via `useExpenseDialog()` —
the same one the Expenses table uses ([Guide 8](./08-feature-walkthrough-adding-an-expense.md)).
The journey closes: chart → totals → matching expenses → one record, and from there you can
edit it.

---

# Part 2: Skipping analysis

## The problem

You bought a $600 laptop for work and got reimbursed. You moved $2,000 between your own
accounts. Delete them and your records are wrong; keep them and every average, chart and
"largest expense" is wrong instead.

What you want is a record that exists but doesn't count. One optional flag does it
(`src/models/expense.ts`):

```ts
excludeFromAnalysis?: boolean;
```

## Why the *negative* is stored

The field is named for what it turns **off**, even though the form's label reads "Include in
analysis". That looks backwards, and it's on purpose.

`excludeFromAnalysis` is optional, so every expense created before this feature existed has
`undefined` there. Since `undefined` isn't `true`, all of them count — which is exactly the
behaviour you want, with **no migration and no backfill**. Had the field been
`includeInAnalysis`, `undefined` would have meant "don't count", and every old expense would
have silently vanished from your totals.

So: store the exception, default to the normal case. And write the rule down once:

```ts
export const isIncludedInAnalysis = (expense: Expense): boolean =>
  expense.excludeFromAnalysis !== true;
```

`!== true` rather than `!expense.excludeFromAnalysis` is deliberate too — it says out loud
that only an explicit `true` excludes anything.

The UI flips it back at the one place the two conventions meet
([Guide 7](./07-forms-and-validation.md)):

```tsx
<Switch
  checked={field.value !== true}
  onChange={(event) => field.onChange(!event.target.checked)}
/>
```

## Record views vs aggregate views

Now the interesting part — *where* the rule applies. The app draws a clean line:

> **Aggregate views** compute a number from many expenses. **Record views** list expenses.
> The flag applies to aggregates only.

| View | Skipped expenses | Why |
|------|------------------|-----|
| Analytics (every chart) | excluded | aggregate |
| Dashboard totals, averages, charts | excluded | aggregate |
| Item Grid | excluded | aggregate |
| Dashboard "Recent expenses" | **shown** (with a "Skipped" chip) | record list |
| Expenses table | **shown** (with a chip, and filterable) | record list |
| CSV / JSON export | **included**, with the flag | it's a backup |

You can see both halves of that decision inside a single method,
`getDashboardStats()`:

```ts
const stored = await this.db.expenses.toArray();
// Aggregates ignore skipped expenses; `recent` below stays a plain record list.
const all = stored.filter(isIncludedInAnalysis);
// …every total computed from `all`…
recent: this.mostRecent(stored, 5),      // ← the unfiltered array
```

One filtered array for the maths, the original for the list. The comment in the real code
exists precisely because the next reader will wonder whether the two variables are a mistake.

## Applying a rule once

For the filtered analytics methods there's an even better trick. Rather than remembering the
filter in `totals`, `byCategory`, `byPaymentMethod`, `byItem`, `byTime` and `listExpenses` —
six chances to forget — every one of them goes through a single private method:

```ts
// Every analytics read goes through here, so skipped expenses are excluded once.
private async load(filter: AnalyticsFilter): Promise<Expense[]> {
  const rows = await this.loadByDateRange(filter.from, filter.to);
  return rows.filter((e) => isIncludedInAnalysis(e) && this.matchesFilter(e, filter));
}
```

Six public methods, one place the rule lives. A new analytics method added tomorrow inherits
it for free — and *that* is the real reason to funnel work through a shared private helper.

The Item Grid can't use `load()` (it reads through the expense repository, not the analytics
one), so it applies the predicate explicitly, right where the aggregation starts:

```ts
// The pivot is an aggregate view, so expenses marked as skipped stay out of it.
const grid = useMemo(
  () => buildExpenseGrid((data ?? []).filter(isIncludedInAnalysis), decimals),
  [data, decimals],
);
```

## Letting the list filter by it

Because the Expenses table *shows* skipped rows, it also needs to filter by them. That's a
third state, not a boolean — you might want all rows, only counted rows, or only skipped ones:

```ts
// Undefined means "no constraint" — both analysed and skipped expenses match.
export type AnalysisFilter = 'included' | 'skipped';
```

The repository reads it as two independent guards:

```ts
if (filter.analysis === 'included' && !isIncludedInAnalysis(e)) return false;
if (filter.analysis === 'skipped'  &&  isIncludedInAnalysis(e)) return false;
```

If `analysis` is absent, neither line fires and everything matches. Modelling "no filter" as
the *absence* of a value beats inventing an `'all'` sentinel that the data layer would then
have to special-case — and the comment above the type earns its place by saying so.

The UI's own state does use an `'all'` option, because a dropdown needs something to select;
`buildExpenseQuery` translates:

```ts
if (filters.analysis !== 'all') filter.analysis = filters.analysis;
```

That's a good general pattern: let the UI have whatever shape is convenient for the UI, and
translate at the boundary rather than pushing display concerns into the data layer.

## Round-tripping

A flag that survives only until your next backup isn't much of a feature. So it's carried in
both directions:

- **CSV export** adds a `Skip Analysis` column (`Yes`/`No`).
- **CSV import** accepts `yes`, `true` or `1`, case-insensitively — because the file may well
  come from a spreadsheet or another tool, and being liberal about input costs nothing here.
- **JSON backup** includes the field in `storedExpenseSchema`, as an optional boolean, so an
  older backup without it restores perfectly.

---

## ✅ What you learned

- A **discriminated union** is the clean way to model "one of several kinds of thing";
  `switch` on the shared field gives you type narrowing *and* a compiler error when you add a
  case and forget to handle it.
- **Drill-down** fetches raw rows once (`listExpenses`, gated by `enabled`) and derives every
  stat and chart in the dialog from that one array.
- A **period** selection intersects its bucket range with the view's range, so drilling in can
  only narrow.
- Charts stay generic by taking an `onSelect` callback and handing back the datum, `id` and
  all — the page assigns meaning.
- Store the **exception**, not the rule: an optional `excludeFromAnalysis` means existing data
  needs no migration, and one predicate (`isIncludedInAnalysis`) defines the rule everywhere.
- Distinguish **aggregate views** (apply the rule) from **record views** (don't), and enforce
  the rule in **one shared place** — like the private `load()` every analytics read passes
  through.

🎓 **That's the tour.** Back to the [index](./README.md), or over to the reference docs:
[Features](../Features.md), [Architecture](../Architecture.md) and
[Analytics & Drill-down](../Analytics.md).
