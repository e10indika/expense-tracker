# Folder Structure

All application code lives under `src/`. The project is organised by _layer_ and by
_feature_, keeping presentation, state, and persistence cleanly separated.

## Tree

```
src/
├── app/                     # Application composition root
│   ├── providers/           #   QueryProvider, ThemeModeProvider, SnackbarProvider, AppProviders
│   ├── router.tsx           #   createHashRouter + lazy-loaded routes
│   └── App.tsx (src root)   #   <AppProviders><RouterProvider/></AppProviders>
├── components/              # Reusable, feature-agnostic UI
│   ├── common/              #   AppIcon (icon-key → react-icons)
│   ├── feedback/            #   EmptyState, LoadingState, ErrorState, ConfirmDialog
│   └── layout/              #   AppLayout, TopBar, NavDrawer, PageContainer
├── contexts/                # React contexts (RepositoryContext)
├── hooks/                   # Reusable hooks (useRepositories, useSettings)
├── lib/                     # Cross-cutting helpers (queryKeys factory)
├── features/                # Feature modules, each with its own pages/
│   ├── dashboard/pages/
│   ├── expenses/pages/
│   ├── categories/pages/
│   ├── paymentMethods/pages/
│   ├── analytics/pages/
│   ├── settings/pages/
│   └── shared/pages/        #   NotFoundPage
├── models/                  # Domain types + Zod schemas (Expense, Category, …)
├── repositories/            # Repository interfaces + Dexie implementations
│   └── dexie/
├── storage/                 # Dexie database definition + seed data
├── theme/                   # MUI palette, typography, theme factory
├── constants/               # App-wide constants (routes, currencies, icons, defaults)
├── utils/                   # Pure helpers (date, money, id, errors)
├── App.tsx                  # Root component
├── main.tsx                 # Bootstrap: seed + mount
└── index.css                # Minimal global reset
```

## What each top-level folder is for

- **app** — The composition root. It wires the whole application together: the provider
  stack (`providers/`), the router (`router.tsx`), and the top-level `App`. Nothing here
  contains business logic; it only assembles other layers.

- **components** — Reusable UI that is not tied to any single feature: layout scaffolding
  (`layout/`), user-feedback primitives (`feedback/`), and shared widgets (`common/`).
  Anything used by two or more features belongs here.

- **contexts** — React context definitions and their providers, kept separate from the
  hooks that read them. Currently holds `RepositoryContext`, the seam that lets the entire
  data backend be swapped by passing a different `value`.

- **hooks** — Reusable React hooks. `useRepositories` exposes the repositories from context;
  `useSettings`/`useUpdateSettings` wrap the settings repository in TanStack Query. Hooks
  are the primary way UI reaches data.

- **lib** — Small cross-cutting utilities that are React/query-aware but not tied to a
  feature. Currently the typed `queryKeys` factory that keeps TanStack Query cache keys
  consistent across the app.

- **features** — Feature-first modules. Each feature (dashboard, expenses, categories,
  payment methods, analytics, settings, shared) owns its own `pages/` (and, in later
  phases, its own components/forms). This keeps feature code cohesive and easy to grow.

- **models** — The domain vocabulary: TypeScript interfaces for each entity plus the Zod
  input schemas used for validation. These types are shared by the UI and the repositories,
  so both agree on the shape of the data.

- **repositories** — The persistence abstraction. It defines _interfaces_ (`ExpenseRepository`
  and friends) and Dexie-backed _implementations_ under `dexie/`. The UI depends on the
  interfaces only, which is what makes the backend swappable.

- **storage** — The concrete IndexedDB layer: the Dexie `AppDatabase` schema and the seed
  logic that populates default categories, payment methods, and settings on first run.
  This is the lowest layer and must never be imported by UI code.

- **theme** — The MUI design system: light/dark palettes, typography scale, and the
  `createAppTheme` factory that assembles them with shape and component overrides.

- **constants** — Static, app-wide values with no logic: route paths, the currency catalog,
  the icon-key lists, default categories/payment methods, and app metadata.

- **utils** — Pure, framework-free helper functions: date range/formatting helpers,
  money rounding/summing, id generation, and typed error classes. Safe to unit test in
  isolation and free of side effects.
