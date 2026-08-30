# Folder Structure

All application code lives under `src/`. The project is organised by _layer_ and by
_feature_, keeping presentation, state, and persistence cleanly separated.

## Tree

```
src/
├── main.tsx                 # Bootstrap: ensureSeeded() + mount React
├── App.tsx                  # Root component: <AppProviders><RouterProvider/></AppProviders>
├── index.css                # Minimal global reset
│
├── app/                     # Application composition root
│   ├── providers/           #   QueryProvider, ThemeModeProvider, SnackbarProvider, AppProviders
│   └── router.tsx           #   createHashRouter + lazy-loaded routes
│
├── components/              # Reusable, feature-agnostic UI
│   ├── common/              #   AppIcon (icon-key → react-icons), ColorPicker, IconPicker
│   ├── feedback/            #   EmptyState, LoadingState, ErrorState, ConfirmDialog, PWAUpdatePrompt
│   └── layout/              #   AppLayout, TopBar, NavDrawer, PageContainer
│
├── charts/                  # Reusable chart primitives
│   ├── CategoryPieChart.tsx #   donut + clickable legend
│   ├── BreakdownBarChart.tsx#   horizontal / vertical bars
│   ├── TimeSeriesChart.tsx  #   line / area over time
│   ├── ChartCard.tsx        #   titled card frame with empty state
│   ├── ChartTooltip.tsx     #   shared hover tooltip
│   └── palette.ts           #   fallback series colors
│
├── contexts/                # React contexts (RepositoryContext)
├── hooks/                   # Reusable hooks (useRepositories, useSettings, useCurrencyFormatter)
├── lib/                     # Cross-cutting helpers (queryKeys factory)
│
├── features/                # Feature modules
│   ├── dashboard/           #   pages/, hooks/ (useDashboardStats)
│   ├── expenses/            #   pages/, components/ (form, details, filter bar),
│   │                        #   hooks/ (useExpenses, useExpenseListState), context/ (dialog provider)
│   ├── analytics/           #   pages/, components/ (AnalyticsFilterBar, MultiSelectFilter),
│   │                        #   hooks/ (useAnalytics), filterState.ts
│   ├── grid/                #   Item Grid: pages/, components/ (GridFilterBar),
│   │                        #   buildExpenseGrid.ts, gridFilterState.ts, exportGridCsv.ts
│   ├── drilldown/           #   components/DrilldownDialog.tsx, selection.ts
│   ├── categories/          #   pages/, components/, hooks/
│   ├── paymentMethods/      #   pages/, components/, hooks/
│   ├── settings/            #   pages/ (SettingsLayout, SettingsPage), components/
│   └── shared/pages/        #   NotFoundPage
│
├── models/                  # Domain types + Zod schemas (expense, category, paymentMethod,
│                            # settings, backup, common)
├── repositories/            # Repository interfaces + Dexie implementations
│   └── dexie/
├── storage/                 # Dexie database definition (db.ts) + seed data (seed.ts)
├── services/                # exportService, importService, maintenanceService
├── theme/                   # MUI palette, typography, theme factory
├── constants/               # routes, currencies, icons, colors, units, defaults, app metadata
├── utils/                   # Pure helpers (date, money, timeBuckets, csv, id, errors)
└── test/                    # Vitest setup (fake-indexeddb, jest-dom)
```

## What each top-level folder is for

- **app** — The composition root. It wires the whole application together: the provider
  stack (`providers/`) and the router (`router.tsx`). Nothing here contains business logic;
  it only assembles other layers. (`App.tsx` and `main.tsx` sit directly in `src/`.)

- **components** — Reusable UI that is not tied to any single feature: layout scaffolding
  (`layout/`), user-feedback primitives (`feedback/`), and shared widgets (`common/`).
  Anything used by two or more features belongs here.

- **charts** — Generic chart primitives built on Recharts. They accept plain
  `{ id, label, value, color? }` data and an optional `onSelect` callback, and know nothing
  about expenses — which is what lets the same bar chart render categories, payment
  methods, items and months.

- **contexts** — React context definitions and their providers, kept separate from the
  hooks that read them. Currently holds `RepositoryContext`, the seam that lets the entire
  data backend be swapped by passing a different `value`.

- **hooks** — Reusable React hooks. `useRepositories` exposes the repositories from context;
  `useSettings`/`useUpdateSettings` wrap the settings repository in TanStack Query;
  `useCurrencyFormatter` builds a formatter from the saved currency and precision. Hooks are
  the primary way UI reaches data.

- **lib** — Small cross-cutting utilities that are React/query-aware but not tied to a
  feature. Currently the typed `queryKeys` factory that keeps TanStack Query cache keys
  consistent across the app.

- **features** — Feature-first modules. Each feature owns its `pages/` plus whatever
  `components/`, `hooks/` and state helpers it needs. Two of them exist purely to present
  aggregates: **grid** (the items × dates pivot, its period navigation and CSV export) and
  **drilldown** (the dialog that opens when you click a chart element or grid row, plus the
  `DrilldownSelection` model that describes what was clicked).

- **models** — The domain vocabulary: TypeScript interfaces for each entity, the Zod input
  schemas used for validation, and the lenient `backup` schemas used when restoring a JSON
  file. These types are shared by the UI and the repositories, so both agree on the shape of
  the data. `expense.ts` also exports the `isIncludedInAnalysis` predicate, the single
  definition of "counts towards aggregates".

- **repositories** — The persistence abstraction. It defines _interfaces_ (`ExpenseRepository`
  and friends) and Dexie-backed _implementations_ under `dexie/`. The UI depends on the
  interfaces only, which is what makes the backend swappable. `AnalyticsRepository` is where
  all grouping, summing and time bucketing lives.

- **storage** — The concrete IndexedDB layer: the Dexie `AppDatabase` schema and the seed
  logic that populates default categories, payment methods, and settings on first run.
  This is the lowest layer and must never be imported by UI code.

- **services** — Larger operations that span repositories and don't belong to one screen:
  `exportService` (CSV + JSON backup), `importService` (CSV merge, JSON replace, with a
  skip-invalid summary) and `maintenanceService` (clear expenses / factory reset).

- **theme** — The MUI design system: light/dark palettes, typography scale, and the
  `createAppTheme` factory that assembles them with shape and component overrides.

- **constants** — Static, app-wide values with no logic: route paths, the currency catalog,
  the icon-key lists, the color palette, quantity units, default categories/payment methods,
  and app metadata.

- **utils** — Pure, framework-free helper functions: date range/formatting helpers, money
  rounding/summing, time bucketing (`timeBuckets.ts`), CSV parse/serialize, id generation,
  and typed error classes. Safe to unit test in isolation and free of side effects.

- **test** — Vitest setup only (`fake-indexeddb` so repository tests can hit a real
  IndexedDB API, plus `@testing-library/jest-dom` matchers). Test files themselves sit next
  to the code they cover, as `*.test.ts(x)`.
