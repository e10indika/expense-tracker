# Architecture

This document describes the architecture of the Expense Tracker: an offline-first,
single-page personal finance app that stores all data locally in the browser (IndexedDB).

## Guiding principles

- **Offline-first.** All reads and writes go to a local database (IndexedDB via Dexie).
  There is no network dependency for core functionality.
- **Layered / clean architecture.** The UI never talks to the database directly. It talks
  to _repository interfaces_, which are the only place that knows about persistence.
- **Backend-swappable.** Because the UI depends on interfaces (not Dexie), the storage
  backend can be replaced (e.g. with a REST implementation) without touching feature code.

## The layers

```
┌───────────────────────────────────────────────────────────┐
│  UI (features/, components/)                                │
│    pages, layout, feedback components                       │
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

### UI → hooks → repositories → Dexie flow

1. A component (e.g. `DashboardPage`) calls `useRepositories()` to obtain the
   `Repositories` object from React context.
2. It wraps repository calls in TanStack Query's `useQuery`/`useMutation`, keyed with the
   typed factory in `src/lib/queryKeys.ts`.
3. The repository method (e.g. `repositories.expenses.count()`) is implemented by a
   `DexieExpenseRepository`, which performs the actual IndexedDB operation.
4. Results flow back up; TanStack Query caches them and re-renders components on change.

**Hard rule:** UI code imports data only through `useRepositories()` (or hooks built on
it, like `useSettings`). It never imports `@/storage/db` or Dexie directly. The single
exception is `main.tsx`, which calls `ensureSeeded()` once at bootstrap.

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

Provider composition (`AppProviders`), outer → inner:
`QueryProvider → RepositoryProvider → ThemeModeProvider → SnackbarProvider → ExpenseDialogProvider`.
`ThemeModeProvider` is inside Query + Repository because it reads and writes settings;
`ExpenseDialogProvider` is innermost so the global Add/Edit expense dialog (opened from the
top bar, dashboard, and expenses page) can use the snackbar and repositories.

## Routing

Routing uses **react-router-dom** with a **hash** data router (`createHashRouter`). Hash
routing is chosen so the app works when hosted as static files on **GitHub Pages** (and any
static host) without server-side rewrite rules — every deep link resolves to `index.html`.

- A single layout route renders `AppLayout` (top bar + drawer + animated outlet).
- `errorElement` is `RouteErrorBoundary`.
- Every page is **lazy-loaded** with `React.lazy` for code splitting; a `Suspense` boundary
  in `AppLayout` shows `LoadingState` during chunk loads.
- Page transitions animate via framer-motion `AnimatePresence` keyed on the pathname.

## Data model

Entities (see `src/models/`):

- **Expense** — `item`, `amount`, `date` (`yyyy-MM-dd`), `notes?`, plus foreign keys
  `categoryId` and `paymentMethodId`.
- **Category** — `name`, `color`, `icon`, `sortOrder`, `isDefault`.
- **PaymentMethod** — `name`, `icon`, optional `color`, `sortOrder`, `isDefault`.
- **AppSettings** — a single row: `themeMode`, `currency`, `decimalPrecision`,
  `defaultCategoryId`, `defaultPaymentMethodId`, `dateFormat`.

Relationships:

- An `Expense` references exactly one `Category` and one `PaymentMethod`
  (`Expense.categoryId → Category.id`, `Expense.paymentMethodId → PaymentMethod.id`).
- `AppSettings.defaultCategoryId` / `defaultPaymentMethodId` optionally reference a
  `Category` / `PaymentMethod`.

The database (`AppDatabase`) is seeded on first run with 15 default categories and 9 default
payment methods; `ensureSeeded()` is an idempotent guard run at startup.
