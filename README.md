# Expense Tracker

A personal expense tracker with **Cloudflare D1 storage**, owner-only GitHub sign-in,
and daily backups to a **separate private GitHub repository**, designed for the
providers' free plans. The React frontend deploys to **GitHub Pages** as a PWA.

**Cloud setup is required before deploying:** follow [Cloud storage & backups](docs/CloudStorage.md).
Without `VITE_API_URL`, local development uses browser-only IndexedDB; export
backups regularly in that mode. Cloud saving requires an internet connection.

> **New to frontend development?** Start with the step-by-step learning guide in
> [`docs/learn/`](docs/learn/README.md) — it explains this project's real code from
> scratch, in plain language.

## Features

- **Expenses** — add, edit, duplicate, view, and delete; item, amount, date, category and
  payment method, plus optional quantity + unit, store, and notes. Fast table with
  pagination and sorting (scales to 100k+ rows).
- **Dashboard** — today/week/month/year spending, average daily, largest expense, top
  category & payment method, a 30-day trend, a cumulative-spend chart, and recent activity.
- **Analytics** — pie / bar / line charts with date-range, category, payment-method and
  **store** filters that update every chart at once, a top-items breakdown, and a
  cumulative-spend view.
- **Interactive drill-down** — click any chart slice, bar, trend point or grid row to see
  the expenses behind it, with its own stats and charts, then open any expense in place.
- **Item Grid** — an items × dates pivot with quantity and price per cell, per-item and
  daily totals, weekly/monthly/custom period navigation, and CSV export.
- **Skip from analysis** — keep a transaction as a record while leaving it out of every
  aggregate (Dashboard, Analytics, Item Grid), and filter the list by it.
- **Categories & Payment methods** — full CRUD with color/icon pickers, case-insensitive
  duplicate prevention, and delete-in-use protection (Settings tabs).
- **Search, filter & sort** — search across item, store, category, notes, and payment
  method; filter by date preset/custom range, category, payment method, price range, and
  analysis inclusion.
- **Import / Export** — CSV export (and import with validation + skip-invalid summary) and
  full JSON backup/restore.
- **Settings** — light/dark/system theme, currency, decimal precision, default
  category/payment method, date format, and a danger zone (clear expenses / factory reset).
- **PWA** — installable, auto-updating; cloud saves require a connection.

## Tech stack

- **React 19** + **TypeScript 6** (`verbatimModuleSyntax`, `erasableSyntaxOnly`)
- **Vite 8** for dev/build (with `@/` → `src/` path alias)
- **MUI 9** (`@mui/material`, `@mui/icons-material`, `@mui/x-date-pickers`) + Emotion
- **react-router-dom 7** — hash-based data router (`createHashRouter`)
- **TanStack Query 5** — cache layer over the repository interface
- **TanStack Table 8** — the expenses data table
- **Cloudflare Workers + D1** — authenticated API and durable cloud storage
- **Dexie 4** — optional browser-only storage and migration source
- **React Hook Form 7** + **Zod 4** — forms and schema validation
- **Recharts 3** — analytics charts
- **date-fns 4** — date utilities
- **framer-motion 12** — page transitions · **react-icons 5** — icon set
- **vite-plugin-pwa** — service worker, manifest, generated icons
- **Vitest 4** + **React Testing Library** — tests · **ESLint** + **Prettier**

## Getting started

```bash
npm install        # install dependencies
npm run dev        # start the Vite dev server (http://localhost:5173)
npm run build      # type-check (tsc -b) then produce a production build in dist/
npm run preview    # preview the production build locally
npm run test       # run the Vitest suite
npm run lint       # run ESLint
npm run typecheck  # type-check without emitting
```

## Architecture in one line

`UI → hooks (TanStack Query) → repositories → authenticated Worker API → Cloudflare D1`

Local browser-only mode uses Dexie/IndexedDB behind the same repository interfaces.

The UI never touches the database directly — it depends only on repository _interfaces_.
Cloud and browser backends share filtering and analytics behavior. Export, restore, and
reset use the selected backend. See [Cloud storage & backups](docs/CloudStorage.md).

## Deployment

First configure the Worker, database, OAuth, backup repository, and `VITE_API_URL`
using [the setup guide](docs/CloudStorage.md). Then push to GitHub and enable **Settings → Pages → GitHub Actions**. The included workflow
([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)) type-checks, tests, builds
with the base path set to your repo name, and publishes to GitHub Pages automatically. Full
details in [Deployment](docs/Deployment.md).

> In cloud mode, expenses are stored in D1 and backed up to your private GitHub repository.
> Never include expense backups or credentials in the public frontend repository.

## Documentation

- **[Cloud storage & backups](docs/CloudStorage.md)** — free-plan setup, owner sign-in, migration, and recovery.

- **[Learning guide](docs/learn/README.md)** — beginner-friendly, step-by-step walkthrough
  of the implementation (start here if you're learning).
- [Features](docs/Features.md) — every screen and behaviour, with the files behind them.
- [Architecture](docs/Architecture.md) — layers, the UI → repositories → Dexie flow, the
  backend-swap seam, state management, routing, and the data model.
- [Analytics & Drill-down](docs/Analytics.md) — the aggregation pipeline, time bucketing,
  the drill-down selection model, and the Item Grid pivot.
- [Folder Structure](docs/FolderStructure.md) — every top-level `src/` folder and why it exists.
- [Deployment](docs/Deployment.md) — GitHub Pages and other static hosts.
- [Future Roadmap](docs/FutureRoadmap.md) — what shipped, what's next, and how to add a
  backend without touching the UI.
