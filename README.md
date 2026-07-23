# Expense Tracker

An **offline-first personal expense tracker** that runs entirely in your browser.
All data lives locally in IndexedDB — **no account, no server, no network** required.
It's a single-page app that builds to static files and deploys to any static host,
including **GitHub Pages**, and installs as a **PWA** that works offline.

> **New to frontend development?** Start with the step-by-step learning guide in
> [`docs/learn/`](docs/learn/README.md) — it explains this project's real code from
> scratch, in plain language.

## Features

- **Expenses** — add, edit, duplicate, view, and delete; fast table with server-side
  pagination and sorting (scales to 100k+ rows).
- **Categories & Payment methods** — full CRUD with color/icon pickers, case-insensitive
  duplicate prevention, and delete-in-use protection.
- **Dashboard** — today/week/month/year spending, average daily, largest expense, top
  category & payment method, a 30-day trend, and recent activity.
- **Analytics** — interactive pie / bar / line charts with date-range, category, and
  payment-method filters that update every chart at once.
- **Search, filter & sort** — search across item, category, notes, and payment method;
  filter by date preset/custom range, category, payment method, and price range.
- **Import / Export** — CSV export (and import with validation + skip-invalid summary) and
  full JSON backup/restore.
- **Settings** — light/dark/system theme, currency, decimal precision, default
  category/payment method, date format, and a danger zone (clear expenses / factory reset).
- **PWA** — installable, offline-capable, auto-updating.

## Tech stack

- **React 19** + **TypeScript 6** (`verbatimModuleSyntax`, `erasableSyntaxOnly`)
- **Vite 8** for dev/build (with `@/` → `src/` path alias)
- **MUI 9** (`@mui/material`, `@mui/icons-material`, `@mui/x-date-pickers`) + Emotion
- **react-router-dom 7** — hash-based data router (`createHashRouter`)
- **TanStack Query 5** — cache layer over the repository interface
- **TanStack Table 8** — the expenses data table
- **Dexie 4** — typed IndexedDB wrapper (the storage backend)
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

`UI (pages/components) → hooks (TanStack Query) → useRepositories() → repository interfaces → Dexie/IndexedDB`

The UI never touches the database directly — it depends only on repository *interfaces*.
Swapping to a real REST backend later means providing a different implementation of those
interfaces; **no UI changes required**. See [Architecture](docs/Architecture.md).

## Deployment

Push to GitHub and enable **Settings → Pages → GitHub Actions**. The included workflow
([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)) type-checks, tests, builds
with the base path set to your repo name, and publishes to GitHub Pages automatically. Full
details in [Deployment](docs/Deployment.md).

> Your expense data never leaves your device — only the static app is deployed.

## Documentation

- **[Learning guide](docs/learn/README.md)** — beginner-friendly, step-by-step walkthrough
  of the implementation (start here if you're learning).
- [Architecture](docs/Architecture.md) — layers, the UI → repositories → Dexie flow, the
  backend-swap seam, state management, routing, and the data model.
- [Folder Structure](docs/FolderStructure.md) — every top-level `src/` folder and why it exists.
- [Deployment](docs/Deployment.md) — GitHub Pages and other static hosts.
- [Future Roadmap](docs/FutureRoadmap.md) — including how to add a backend without touching the UI.
