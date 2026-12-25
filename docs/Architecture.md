# Architecture

> Cloudflare D1, owner-only GitHub sign-in, and private GitHub backups are now implemented.
> See [Cloud storage & backups](CloudStorage.md) for setup and current behavior.
> Browser-only descriptions below apply when `VITE_API_URL` is unset.

This document describes the architecture of the Expense Tracker: an offline-first,
single-page personal finance app that stores all data locally in the browser (IndexedDB).

## Guiding principles

- **Offline-first.** All reads and writes go to a local database (IndexedDB via Dexie).
  There is no network dependency for core functionality.
- **Layered / clean architecture.** The UI never talks to the database directly. It talks
  to _repository interfaces_, which are the only place that knows about persistence.
- **Backend-swappable.** Because the UI depends on interfaces (not Dexie), the storage
  backend can be replaced (e.g. with a REST implementation) without touching feature code.
- **Aggregation belongs to the data layer.** Grouping, summing and time bucketing happen
  behind `AnalyticsRepository`, so a future server implementation can push the same work
  into SQL without any UI change.

## The layers

```
┌───────────────────────────────────────────────────────────┐
│  UI (features/, components/, charts/)                       │
│    pages, layout, feedback components, chart primitives     │
└───────────────▲───────────────────────────────────────────┘
                │ React hooks (useQuery / useMutation)
┌───────────────┴───────────────────────────────────────────┐
│  Hooks + Context (hooks/, contexts/, lib/queryKeys)         │
│    useRepositories(), useSettings(), TanStack Query keys    │
└───────────────▲───────────────────────────────────────────┘
                │ Repositories interface (Repositories)
┌───────────────┴───────────────────────────────────────────┐
│  Repositories (repositories/)                               │
│    ExpenseRepository, CategoryRepository, …  (interfaces)   │
│    DexieXxxRepository                          (impl)       │
└───────────────▲───────────────────────────────────────────┘
                │ Dexie tables
┌───────────────┴───────────────────────────────────────────┐
│  Storage (storage/)                                         │
│    AppDatabase (Dexie), seed data                           │
└───────────────────────────────────────────────────────────┘
```

Pure helpers in `utils/` (money, dates, time bucketing, CSV) sit beside these layers and
are imported by both the repositories and the UI — they have no dependencies of their own.

### UI → hooks → repositories → Dexie flow

1. A component (e.g. `DashboardPage`) calls `useRepositories()` to obtain the
   `Repositories` object from React context.
2. It wraps repository calls in TanStack Query's `useQuery`/`useMutation`, keyed with the
   typed factory in `src/lib/queryKeys.ts`.
3. The repository method (e.g. `repositories.expenses.count()`) is implemented by a
   `DexieExpenseRepository`, which performs the actual IndexedDB operation.
4. Results flow back up; TanStack Query caches them and re-renders components on change.

**Hard rule:** UI code imports data only through `useRepositories()` (or hooks built on
it, like `useSettings`). It never imports `@/storage/db` or Dexie directly. The exceptions
are `main.tsx`, which calls `ensureSeeded()` once at bootstrap, and
`importService`/`maintenanceService`, which need one transaction spanning all tables.

## The backend-swap seam

`RepositoryProvider` (in `src/contexts/RepositoryContext.tsx`) accepts an optional `value`
prop and defaults to the `repositories` Dexie singleton:

```tsx
<RepositoryProvider>            {/* uses the default Dexie repositories */}
<RepositoryProvider value={myRestRepositories}>  {/* swap the whole backend */}
```

To add a REST backend later:

1. Implement the `Repositories` interface (`ExpenseRepository`, `CategoryRepository`,
   `PaymentMethodRepository`, `SettingsRepository`, `AnalyticsRepository`) with
   `fetch`-based classes, e.g. `RestExpenseRepository`. Aggregation (`AnalyticsRepository`)
   naturally moves server-side (a SQL `GROUP BY`) instead of streaming local records.
2. Build a `Repositories` object from those classes.
3. Pass it to `AppProviders`/`RepositoryProvider` via the `repositories` prop.

No page, hook, or component changes are required — they depend on the interface only.

## State management

- **Server / persisted state** (everything in IndexedDB) is managed by **TanStack Query**.
  Query keys live in `src/lib/queryKeys.ts`. The client is configured once in
  `QueryProvider` (`staleTime` 30s, `gcTime` 5m, `retry` 1, no refetch on window focus).
- **UI / app state** uses **React context**:
  - `ThemeModeProvider` — theme mode (`light | dark | system`), resolves the effective
    palette, persists to `localStorage` and mirrors it into settings.
  - `SnackbarProvider` — a single app-wide snackbar exposed via `useSnackbar().notify(...)`.
  - `RepositoryContext` — provides the `Repositories` implementation.
- **Per-screen filter state** is local and derived. Each analytical screen owns a plain
  state object plus a pure function that turns it into a repository filter:
  `features/analytics/filterState.ts` (`resolveRange`, `toAnalyticsFilter`),
  `features/grid/gridFilterState.ts` (`resolveGridRange`, `shiftGridPeriod`) and
  `features/expenses/hooks/useExpenseListState.ts` (`buildExpenseQuery`). Because the
  derived filter is part of the query key, changing a control re-runs exactly the affected
  queries.

Provider composition (`AppProviders`), outer → inner:
`QueryProvider → RepositoryProvider → ThemeModeProvider → SnackbarProvider → ExpenseDialogProvider`.
`ThemeModeProvider` is inside Query + Repository because it reads and writes settings;
`ExpenseDialogProvider` is innermost so the global Add/Edit/View expense dialogs (opened
from the top bar, dashboard, expenses page, and the drill-down dialog) can use the snackbar
and repositories.

## Routing

Routing uses **react-router-dom** with a **hash** data router (`createHashRouter`). Hash
routing is chosen so the app works when hosted as static files on **GitHub Pages** (and any
static host) without server-side rewrite rules — every deep link resolves to `index.html`.

- A single layout route renders `AppLayout` (top bar + drawer + animated outlet).
- `errorElement` is `RouteErrorBoundary`.
- Every page is **lazy-loaded** with `React.lazy` for code splitting; a `Suspense` boundary
  in `AppLayout` shows `LoadingState` during chunk loads.
- Page transitions animate via framer-motion `AnimatePresence` keyed on the pathname.

Route table (`src/constants/routes.ts`, `src/app/router.tsx`):

| Path | Screen |
| --- | --- |
| `/` | Dashboard |
| `/expenses` | Expenses list |
| `/analytics` | Analytics |
| `/grid` | Item Grid (items × dates pivot) |
| `/settings` | Settings → General (index route of `SettingsLayout`) |
| `/settings/categories` | Settings → Categories |
| `/settings/payment-methods` | Settings → Payment Methods |
| `/categories`, `/payment-methods` | legacy redirects (`<Navigate … replace />`) |
| `*` | Not found |

`SettingsLayout` is a nested layout route: it renders the Settings header and tab bar plus
its **own** inner `Suspense` + `Outlet`, so switching tabs only replaces the area below the
tabs. Categories and Payment Methods are configuration screens, so they live inside
Settings rather than in the top-level navigation (`NavDrawer` lists Dashboard, Expenses,
Analytics, Item Grid, Settings).

## Data model

Entities (see `src/models/`):

- **Expense** — `item`, `amount`, `date` (`yyyy-MM-dd`), optional `qty` + `unit`,
  optional `store`, optional `notes`, optional `excludeFromAnalysis`, plus foreign keys
  `categoryId` and `paymentMethodId`.
- **Category** — `name`, `nameLower`, `color`, `icon`, `sortOrder`, `isDefault`.
- **PaymentMethod** — `name`, `nameLower`, `icon`, optional `color`, `sortOrder`,
  `isDefault`.
- **AppSettings** — a single row: `themeMode`, `currency`, `decimalPrecision`,
  `defaultCategoryId`, `defaultPaymentMethodId`, `dateFormat`.

Relationships:

- An `Expense` references exactly one `Category` and one `PaymentMethod`
  (`Expense.categoryId → Category.id`, `Expense.paymentMethodId → PaymentMethod.id`).
- `AppSettings.defaultCategoryId` / `defaultPaymentMethodId` optionally reference a
  `Category` / `PaymentMethod`.
- `store`, `qty` and `unit` are deliberately **plain fields, not entities** — free text and
  numbers with no configuration of their own. Distinct `store` and `item` values are
  surfaced as autocomplete and filter options by `ExpenseRepository.suggestValues()`, which
  derives them from the stored expenses instead of a separate table.

The database (`AppDatabase`) is seeded on first run with 15 default categories and 9 default
payment methods; `ensureSeeded()` is an idempotent guard run at startup.

### Indexes, and what is filtered in memory

`storage/db.ts` is still on **schema version 1**:

```
expenses: '&id, date, categoryId, paymentMethodId, amount, createdAt,
           [date+categoryId], [date+paymentMethodId]'
```

`qty`, `unit`, `store` and `excludeFromAnalysis` are stored but **not indexed** — Dexie
persists arbitrary object properties, so adding them needed no migration. The consequence
is that queries narrow by `date` through the index first, then filter the remaining rows in
memory (`DexieExpenseRepository.matches`, `DexieAnalyticsRepository.matchesFilter`).
Indexing any of these fields later means bumping `this.version(...)` in `storage/db.ts`.

## Analysis inclusion (`excludeFromAnalysis`)

An expense can be kept as a record while being left out of every aggregate. This is a
single optional flag on the model plus one helper:

```ts
export const isIncludedInAnalysis = (expense: Expense): boolean =>
  expense.excludeFromAnalysis !== true;
```

The rule is applied in exactly the places that aggregate:

| Where | Behaviour |
| --- | --- |
| `DexieAnalyticsRepository.load()` | every filtered analytics read drops skipped rows once, centrally |
| `DexieAnalyticsRepository.getDashboardStats()` | totals, averages, top category/payment and the 30-day series ignore skipped rows; `recent` is a plain record list and still shows them (flagged with a "Skipped" chip) |
| `ExpenseGridPage` | the pivot is an aggregate, so rows are filtered with `isIncludedInAnalysis` before `buildExpenseGrid` |
| `DexieExpenseRepository.query()` | honours `ExpenseFilter.analysis` (`'included' \| 'skipped'`; absent means no constraint) so the list can show either set |

The flag round-trips through CSV (`Skip Analysis` column; import accepts `yes`/`true`/`1`)
and JSON backup (`storedExpenseSchema`). The expense form writes it explicitly on every
save, so re-including an expense overwrites a stored `true`.

## Repository surface

`ExpenseRepository` (`src/repositories/ExpenseRepository.ts`) extends the shared
`CrudRepository` with:

```ts
query(q: ExpenseQuery): Promise<ExpenseQueryResult>;   // filter + sort + offset/limit
getByDateRange(from: string, to: string): Promise<Expense[]>;
countByCategory(categoryId: ID): Promise<number>;
countByPaymentMethod(paymentMethodId: ID): Promise<number>;
suggestValues(): Promise<ExpenseSuggestions>;          // { items, stores } — distinct, sorted
```

`ExpenseFilter` supports `search`, `categoryIds`, `paymentMethodIds`, `dateFrom`, `dateTo`,
`minAmount`, `maxAmount` and `analysis`. Search matches item, notes, store, category name
and payment-method name.

`AnalyticsRepository` (`src/repositories/AnalyticsRepository.ts`) is the aggregation seam:

```ts
getDashboardStats(): Promise<DashboardStats>;
totals(filter: AnalyticsFilter): Promise<Totals>;
byCategory(filter: AnalyticsFilter): Promise<CategoryTotal[]>;
byPaymentMethod(filter: AnalyticsFilter): Promise<PaymentMethodTotal[]>;
byItem(filter: AnalyticsFilter, limit?: number): Promise<ItemTotal[]>;
byTime(filter: AnalyticsFilter, granularity: TimeGranularity): Promise<TimeBucket[]>;
listExpenses(filter: AnalyticsFilter): Promise<Expense[]>;
```

`AnalyticsFilter` is `{ from?, to?, categoryIds?, paymentMethodIds?, stores? }`. All methods
return IDs and numbers only — names, colors and icons are joined in the UI, which keeps the
repository free of presentation concerns.

`listExpenses` is the one method that returns raw rows. It exists for the **drill-down**
dialog, which needs the individual expenses behind a clicked chart element and derives its
own sub-aggregates client-side from that single fetch.

## Aggregate views

Two feature modules exist purely to present aggregates. Both reuse the shared bucketing
helpers in `src/utils/timeBuckets.ts` (`bucketize`, `bucketKeys`, `bucketKeyOfISO`,
`bucketLabel`, `periodRangeOf`, `cumulate`, `granularityForSpan`), which is also what
`DexieAnalyticsRepository.byTime` uses — one bucketing implementation, three consumers.

- **`features/grid/`** — the Item Grid. `buildExpenseGrid` pivots expenses into an
  items × dates matrix (columns are only dates that actually have expenses), with per-cell
  quantity, per-row totals, per-column daily totals and a grand total.
  `gridFilterState.ts` owns weekly/monthly/custom period navigation, and
  `exportGridCsv.ts` serializes the on-screen matrix to CSV.
- **`features/drilldown/`** — the drill-down dialog. `selection.ts` defines the
  `DrilldownSelection` union (`category | paymentMethod | item | period`) plus
  `matchesSelection` and `selectionRange`; `DrilldownDialog` fetches once via
  `listExpenses` and derives stats, two time series and a row list from it.

Charts in `src/charts/` accept an optional `onSelect` callback, which is what makes pie
slices, legend rows, bars and time-series points clickable. The charts stay generic: they
hand back the datum they were given and know nothing about expenses.

## Where to read next

- [Features](./Features.md) — user-facing behaviour of every screen.
- [Analytics & Drill-down](./Analytics.md) — the aggregation pipeline in detail.
- [Folder Structure](./FolderStructure.md) — what each `src/` folder is for.
- [Future Roadmap](./FutureRoadmap.md) — what is shipped and what comes next.
