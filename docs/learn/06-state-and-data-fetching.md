# 6. State & Data Fetching 🟡

In [Guide 5](./05-the-data-layer.md) we learned *where* data lives and *how* the app reads
and writes it (repositories). This guide is about the next question: how does a component
actually **get** that data onto the screen, and keep it fresh when it changes?

To get there, we need two building blocks: **state** and **async/await**. Then we'll meet
the tool that ties them together: **TanStack Query**.

---

## First: what is "state"?

**State** is *data that can change over time, and when it changes, the screen should
update.* 

*Analogy:* A whiteboard. What's written on it is the "state." When you erase and rewrite
something, anyone looking at the whiteboard sees the new value. In React, when state
changes, React automatically re-draws the parts of the screen that depend on it.

Examples of state in this app:
- The list of expenses currently shown.
- Whether the "Add Expense" dialog is open or closed.
- Which theme (light/dark) is active.
- Your search text on the Expenses screen.

React's most basic state tool is the `useState` **hook**. You'll see it in many
components, e.g. in `CategoriesPage.tsx`:

```ts
const [search, setSearch] = useState('');
```

Read this as: "`search` is a piece of state that starts as an empty string; call
`setSearch('coffee')` to change it, and the screen will re-draw with the new value."

> **Hook** = a special function whose name starts with `use`, letting a component tap into
> React features (like state) or shared logic. Hooks must be called at the top of a
> component, not inside loops or conditions.

---

## Second: async, Promises, and `await`

Reading from the database **takes time** (a few milliseconds, but not instant). Code that
takes time is called **asynchronous** (or **async**) — it doesn't finish on the spot.

> **Promise** = an IOU for a value that will be ready later. "I promise to give you the
> expenses soon."
>
> **`async` / `await`** = the syntax for working with Promises. Mark a function `async`,
> then `await` a Promise to pause until its value is ready.

Example from the repository:

```ts
async create(input: CreateExpense): Promise<Expense> {
  const entity = this.toEntity(input, Date.now());
  await this.db.expenses.add(entity);  // wait for the write to finish
  return entity;
}
```

`await this.db.expenses.add(entity)` means "start saving, and don't move on until it's
done." Without `await`, the code would race ahead before the save completed.

---

## Why fetching-and-caching is genuinely hard

You might think: "just call `repositories.expenses.getAll()` and show the result." But
doing that well involves a surprising amount of bookkeeping:

- While it's loading, show a spinner.
- If it fails, show an error with a "retry" button.
- Once loaded, **remember** the result so you don't re-fetch it every time the component
  re-draws (that would be slow and flickery). This memory is called a **cache**.
- When the data *changes* (you add an expense), throw away the stale cached copy and fetch
  fresh — but *only* the parts that changed.
- If two components need the same data, fetch it once and share it.

Writing all this by hand, for every screen, is tedious and error-prone. That's exactly the
problem **TanStack Query** solves.

---

## TanStack Query: the smart data assistant

TanStack Query does all that bookkeeping for you. It splits data work into two ideas:

- **Queries** = *reading* data ("get me the categories").
- **Mutations** = *changing* data ("add this expense", "delete that category").

### Setup: the QueryClient

It's configured once, in `src/app/providers/QueryProvider.tsx`:

```tsx
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,          // treat data as "fresh" for 30 seconds
      gcTime: 5 * 60_000,          // keep unused data cached for 5 minutes
      retry: 1,                    // if a fetch fails, try once more
      refetchOnWindowFocus: false, // don't re-fetch just because you clicked back
    },
  },
});
```

- **`staleTime`** — how long fetched data is considered "fresh." For 30 seconds, Query
  won't bother re-fetching; after that, it may refresh in the background.
- **`gcTime`** (garbage-collection time) — how long to keep data cached after nothing is
  using it, before discarding it to free memory.
- **`retry: 1`** — one automatic retry on failure.

This `QueryProvider` is the outermost provider from [Guide 4](./04-how-the-app-starts.md),
so the whole app shares one cache.

---

## A query in action: loading expenses

Here's `useExpenses` (`src/features/expenses/hooks/useExpenses.ts`):

```ts
export function useExpenses(query: ExpenseQuery): UseQueryResult<ExpenseQueryResult> {
  const { expenses } = useRepositories();
  return useQuery({
    queryKey: queryKeys.expenses.list(query),
    queryFn: () => expenses.query(query),
    placeholderData: (previous) => previous,
  });
}
```

Let's read it line by line:

- `const { expenses } = useRepositories();` — grab the expenses repository (the librarian).
- `useQuery({ ... })` — set up a query. It needs two key things:
  - **`queryFn`** (query function) — *how* to get the data. Here: ask the repository to run
    the query. This returns a Promise, and Query handles the `await` for you.
  - **`queryKey`** — a unique **label** for this data in the cache (explained next).
- `placeholderData: (previous) => previous` — a nice touch: while re-fetching (e.g. you
  changed a filter), keep showing the previous results instead of flashing a spinner.

What does `useQuery` give back? An object full of ready-to-use state. In `ExpensesPage.tsx`:

```ts
const { data, isLoading, isError, error, refetch, isFetching } = useExpenses(query);
```

- `data` — the fetched result (or `undefined` while loading).
- `isLoading` — `true` on the first load → show a spinner.
- `isError` / `error` — did it fail, and why → show an error state.
- `isFetching` — is a background refresh happening → show a subtle progress bar.
- `refetch` — a function to manually re-run the query (used by "Try again" buttons).

The page then uses these to decide what to draw — spinner, error, empty state, or the table.
**You never write the loading/error bookkeeping yourself; Query hands it to you.**

---

## Query keys: labels for the cache

A **query key** is the unique name Query files each piece of cached data under. Think of it
like a label on a storage box. They're all defined in one place,
`src/lib/queryKeys.ts`, so they stay consistent:

```ts
export const queryKeys = {
  expenses: {
    all: ['expenses'] as const,
    list: (params?: unknown) => ['expenses', 'list', params ?? null] as const,
    detail: (id: string) => ['expenses', 'detail', id] as const,
    suggestions: ['expenses', 'suggestions'] as const,
    range: (from: string, to: string) => ['expenses', 'range', from, to] as const,
  },
  analytics: {
    all: ['analytics'] as const,
    byCategory: (filter?: unknown) => ['analytics', 'byCategory', filter ?? null] as const,
    byTime: (filter?: unknown, granularity?: unknown) =>
      ['analytics', 'byTime', filter ?? null, granularity ?? null] as const,
    // …plus totals, byPaymentMethod, byItem, expenses
  },
  categories: { all: ['categories'] as const },
  dashboard: { stats: ['dashboard', 'stats'] as const },
  // ...
};
```

Keys are arrays, and they're **hierarchical** (nested). `['expenses']` is the "parent" of
`['expenses', 'list', ...]` and `['expenses', 'detail', ...]`. This nesting matters for the
next idea.

Notice `list(query)` includes the actual `query` object in the key. The same trick appears
throughout: `range(from, to)` for the Item Grid's visible week, and every `analytics.*` key
embeds the current filter. Each unique combination of filters/sort/page therefore gets its
*own* cache entry — so switching back to a previous filter can show instantly-cached
results, and changing a filter automatically triggers a fresh fetch without anyone calling
"refetch".

### Not fetching at all: `enabled`

Sometimes you want a query defined but *dormant*. The drill-down dialog is the example
(`useAnalyticsExpenses` in `src/features/analytics/hooks/useAnalytics.ts`):

```ts
return useQuery({
  queryKey: queryKeys.analytics.expenses(filter),
  queryFn: () => analytics.listExpenses(filter),
  enabled,                       // the dialog passes `open` here
  placeholderData: (previous) => previous,
});
```

Hooks must always be called, unconditionally — you can't wrap `useQuery` in an `if`. So
instead of *not calling* it, you call it with `enabled: false` and it simply doesn't run.
A closed dialog costs nothing; the moment it opens, the query fires.

---

## Mutations: changing data

Reading is only half the story. When you *add* an expense, you use a **mutation**. Here's
`useCreateExpense` from the same file:

```ts
export function useCreateExpense(): UseMutationResult<Expense, Error, CreateExpense> {
  const { expenses } = useRepositories();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateExpense) => expenses.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
    },
  });
}
```

- **`mutationFn`** — *how* to make the change: call `expenses.create(input)` (the repository
  again).
- **`onSuccess`** — runs after the change succeeds. This is where the magic happens…

---

## Invalidation: "this data changed — refetch it"

When you add an expense, several things on screen are now out of date: the expenses table,
the dashboard totals, the analytics charts. Their cached copies are stale.

**Invalidation** is how you tell Query "this cached data is no longer trustworthy; mark it
stale and refetch it." That's what `invalidateQueries` does:

```ts
void queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all });
```

Because query keys are **hierarchical**, invalidating `['expenses']` (the parent)
invalidates *every* expense query beneath it — every filtered list, every page, every
detail. One line refreshes them all.

So the full flow when you add an expense is:

```mermaid
sequenceDiagram
    participant U as You
    participant M as useCreateExpense (mutation)
    participant R as Repository → Dexie
    participant Q as Query cache
    participant S as Screen

    U->>M: submit the form
    M->>R: expenses.create(input)
    R-->>M: saved ✅ (onSuccess fires)
    M->>Q: invalidate expenses, dashboard, analytics
    Q->>R: automatically re-fetch the stale data
    R-->>Q: fresh data
    Q-->>S: components re-draw with new data
```

The beautiful part: the Expenses table and the Dashboard **update themselves**. You didn't
write any code to manually refresh them — you just said "this changed," and Query refetched
whatever was affected. This is why the app feels so responsive with so little code.

> The `settings` mutation does something slightly fancier — it *also* writes the new value
> straight into the cache with `setQueryData` so the theme switches instantly, then
> invalidates. Peek at `src/hooks/useSettings.ts` if you're curious.

---

## Two kinds of state, side by side

It's worth being clear that this app has **two** kinds of state, handled by two tools:

| Kind | What it is | Managed by | Example |
|------|-----------|-----------|---------|
| **Server / persisted state** | Data that lives in the database | **TanStack Query** | expenses, categories, settings |
| **UI state** | Temporary, screen-only state | React `useState` / `useReducer` / context | is a dialog open, search text, theme mode |

For example, the Expenses screen's filters and current page are UI state (managed by a
`useReducer` in `useExpenseListState.ts`), while the actual expenses are server state
(managed by `useExpenses`). The filters get turned into a query, and Query fetches the
matching data. They work together.

Every filterable screen follows the same two-part shape, and it's worth recognising because
you'll see it three times in this codebase:

| Screen | UI state (what you picked) | Pure function that derives the query |
|--------|---------------------------|--------------------------------------|
| Expenses | `useExpenseListState.ts` | `buildExpenseQuery(state)` |
| Analytics | `features/analytics/filterState.ts` | `toAnalyticsFilter(state)` |
| Item Grid | `features/grid/gridFilterState.ts` | `resolveGridRange(state)` |

Keeping the *derivation* in a plain function (no React, no hooks) means it can be reasoned
about and unit-tested on its own — and the component just does
`useMemo(() => toAnalyticsFilter(filterState), [filterState])`.

---

## ✅ What you learned

- **State** is data that changes over time and re-draws the screen; the basic tool is
  `useState`.
- Database work is **async**: functions return a **Promise**, and you `await` it.
- Fetching data *well* (loading, errors, caching, refreshing) is hard, so the app uses
  **TanStack Query**.
- **Queries** read data (`useQuery` gives you `data`, `isLoading`, `isError`, …).
  **Mutations** change data (`useMutation`).
- **Query keys** label cached data and are **hierarchical**. After a mutation,
  **invalidation** marks the affected keys stale so Query auto-refetches them — which is
  why the table and dashboard update themselves.

➡️ **Next:** [Guide 7: Forms & validation](./07-forms-and-validation.md) — how the app
captures and checks what you type before it ever reaches a mutation.
