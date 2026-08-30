# 3. Project Structure 🟢

A real project has *a lot* of files. If you don't know the map, it feels overwhelming.
Good news: this project is neatly organized, and once you learn the map, you'll always
know where to look.

Almost all the code lives in one folder: **`src/`** (short for "source"). Let's tour it.

---

## The big idea: organized by *layer* and by *feature*

Two organizing principles are at work:

1. **Layers** — code is separated by *job*. UI code is kept apart from data code, which is
   kept apart from database code. (We'll see why this matters in
   [Guide 5](./05-the-data-layer.md).)
2. **Features** — each screen/feature (expenses, categories, dashboard…) gets its own
   folder with everything it needs.

*Analogy:* A well-organized house. Layers are like "plumbing vs electrical vs furniture" —
different systems kept separate. Features are like rooms — the kitchen has its own sink,
stove, and cabinets all together.

---

## The `src/` tree

```
src/
├── main.tsx                # The entry point — the very first code that runs
├── App.tsx                 # The root component; wraps everything else
├── index.css               # A tiny bit of global styling
│
├── app/                    # "Composition root": wires the whole app together
│   ├── providers/          #   Shared setup (data cache, theme, notifications)
│   └── router.tsx          #   Which screen shows for which web address
│
├── models/                 # The shapes of your data (Expense, Category, …) + rules
├── storage/                # The actual browser database (Dexie) + starter data
├── repositories/           # The "middlemen" that read/write data (see Guide 5)
│   └── dexie/              #   The database-specific version of those middlemen
│
├── hooks/                  # Reusable bits of logic components can plug into
├── contexts/               # App-wide shared values (e.g. which database to use)
├── lib/                    # Small cross-cutting helpers (query cache keys)
│
├── features/               # One folder per screen/feature
│   ├── dashboard/
│   ├── expenses/
│   ├── analytics/
│   ├── grid/              #   The Item Grid (items × dates pivot)
│   ├── drilldown/         #   The "click a chart to see the expenses" dialog
│   ├── categories/
│   ├── paymentMethods/
│   ├── settings/
│   └── shared/            #   Bits shared between features (e.g. "page not found")
│
├── components/             # Reusable UI not tied to one feature
│   ├── layout/            #   The frame: top bar, side menu, page wrapper
│   ├── feedback/          #   Loading spinner, empty state, error, confirm dialog
│   └── common/            #   Small shared widgets (icons, color/icon pickers)
│
├── charts/                 # Reusable chart components (pie, bar, line)
├── theme/                  # Colors, fonts, and the light/dark theme
├── constants/              # Fixed values: routes, currencies, default data, icons, units
├── utils/                  # Pure helper functions (dates, money, time buckets, CSV, ids)
├── services/               # Bigger tasks: import/export, reset the app
└── test/                   # Test setup (the tests themselves sit next to the code)
```

Let's go through the important folders one at a time.

---

## `app/` — where everything is wired together

This is the **composition root** — think of it as the fuse box and control panel of the
house. It doesn't contain business logic; it just connects the other parts.

- **`app/providers/`** — "providers" are wrappers that make something available to the
  whole app (the data cache, the theme, pop-up notifications). Explained in
  [Guide 4](./04-how-the-app-starts.md).
- **`app/router.tsx`** — the list matching web addresses to screens.

*(Note: `App.tsx` and `main.tsx` sit directly in `src/`, not inside `app/`.)*

---

## `models/` — the shapes of your data

A **model** describes what a piece of data looks like — its fields and their types. For
example, `models/expense.ts` says an expense has an `item` (text), an `amount` (number),
a `date`, and so on. Models also include **Zod schemas**, the validation rules.

These shapes are shared by the whole app, so the UI and the database always agree on what
"an expense" is. Full detail in [Guide 5](./05-the-data-layer.md).

---

## `storage/` — the real database

The lowest layer. `storage/db.ts` defines the actual **IndexedDB** database (via Dexie),
and `storage/seed.ts` fills it with starter data (the 15 default categories and 9 payment
methods) the first time you open the app.

**Rule:** UI code never touches this folder directly. It always goes through
`repositories/` (next). This separation is the single most important design idea in the
app.

---

## `repositories/` — the middlemen for data

A **repository** is an object whose only job is to read and write one kind of data. There's
an `ExpenseRepository`, a `CategoryRepository`, and so on.

Crucially, `repositories/` first defines *what* each repository can do (an **interface** —
a contract), and `repositories/dexie/` provides the version that actually uses the Dexie
database. The rest of the app depends only on the contract, never on the database details.

*Why bother?* So the storage could be swapped later (say, for a real server) without
rewriting any screens. We unpack this fully in [Guide 5](./05-the-data-layer.md).

---

## `hooks/`, `contexts/`, `lib/` — the glue between UI and data

- **`hooks/`** — A **hook** is a reusable function (its name starts with `use`) that lets a
  component "hook into" some capability. `useRepositories()` hands a component the
  repositories; `useSettings()` fetches your settings. See
  [Guide 6](./06-state-and-data-fetching.md).
- **`contexts/`** — A **context** is a way to share one value with every component without
  passing it down by hand. `RepositoryContext` shares the repositories app-wide.
- **`lib/`** — Small shared helpers. Here it holds `queryKeys.ts`, the labels TanStack
  Query uses to organize its cache.

---

## `features/` — one folder per screen

Each feature folder is self-contained. Expenses is the richest example:

```
features/expenses/
├── pages/         # The full screen (ExpensesPage.tsx)
├── components/    # Pieces used only here (the form dialog, filter bar, details view)
├── hooks/         # Data + state logic (useExpenses, useExpenseListState)
└── context/       # The dialog manager that opens the Add/Edit popup
```

Keeping a feature's parts together means you can understand or change one feature without
hunting all over the codebase.

Two feature folders aren't really "screens" in the usual sense — they exist to *present
aggregates*, and both are covered in their own guides:

```
features/grid/                  # → Guide 13
├── pages/                      #   The Item Grid screen
├── components/                 #   The period navigation bar
├── buildExpenseGrid.ts         #   Turns a flat list into an items × dates matrix
├── gridFilterState.ts          #   Which week/month you're looking at
└── exportGridCsv.ts            #   Writes the matrix out as a spreadsheet

features/drilldown/             # → Guide 14
├── components/                 #   The dialog that opens when you click a chart
└── selection.ts                #   Describes *what* you clicked (a category? a month?)
```

Notice `drilldown` has no `pages/` at all. It's a *dialog* opened from other screens
(Analytics and the Item Grid), so it never owns a web address of its own.

---

## `components/` — reusable UI

UI pieces used by *more than one* feature live here:

- **`layout/`** — the app's frame: `TopBar` (top bar), `NavDrawer` (side menu),
  `AppLayout` (the whole shell), `PageContainer` (the padded wrapper each page sits in).
- **`feedback/`** — how the app talks back to you: `LoadingState` (spinner),
  `EmptyState` ("nothing here yet"), `ErrorState` ("something went wrong"),
  `ConfirmDialog` ("are you sure?").
- **`common/`** — small shared widgets: `AppIcon` (turns an icon name into a picture),
  `ColorPicker`, `IconPicker`.

These get their own tour in [Guide 9](./09-theming-and-ui-building-blocks.md).

---

## The rest

- **`charts/`** — reusable chart components ([Guide 10](./10-charts-and-analytics.md)).
- **`theme/`** — the color palettes, fonts, and light/dark theme setup.
- **`constants/`** — values that never change while the app runs: route paths, the list of
  currencies, the default categories/payment methods, and icon names.
- **`utils/`** — small, pure helper functions (they take input and return output, with no
  side effects): date math, money rounding, grouping dates into buckets
  (`timeBuckets.ts`), reading/writing CSV, generating unique IDs, error types.
- **`services/`** — larger operations that don't belong to a single screen: exporting to
  CSV/JSON, importing files, and the "reset the app" logic.
- **`test/`** — just the setup file that prepares the test environment. The tests themselves
  live beside the code they check, named `something.test.ts`.

---

## "I want to change X → look here" 🗺️

| I want to change... | Go to... |
|---------------------|----------|
| What a screen looks like | `src/features/<feature>/pages/` |
| The Add/Edit Expense form | `src/features/expenses/components/ExpenseFormDialog.tsx` |
| The fields an expense has | `src/models/expense.ts` |
| The default categories / payment methods | `src/constants/defaults.ts` |
| The list of currencies | `src/constants/currencies.ts` |
| The suggested quantity units | `src/constants/units.ts` |
| How data is saved/read | `src/repositories/dexie/` |
| How totals and chart data are calculated | `src/repositories/dexie/DexieAnalyticsRepository.ts` |
| How data is grouped by day / week / month | `src/utils/timeBuckets.ts` |
| The database tables/indexes | `src/storage/db.ts` |
| The app's colors / dark mode | `src/theme/` |
| The top bar or side menu | `src/components/layout/` |
| The loading / empty / error messages | `src/components/feedback/` |
| The charts | `src/charts/` |
| The Item Grid layout / totals | `src/features/grid/` |
| What happens when you click a chart | `src/features/drilldown/` |
| Which screen shows at which address | `src/app/router.tsx` and `src/constants/routes.ts` |
| App-wide setup (cache, theme, alerts) | `src/app/providers/` |
| Date or money formatting helpers | `src/utils/date.ts`, `src/utils/money.ts` |
| Import / export logic | `src/services/` |

Bookmark this table — you'll use it constantly.

---

## ✅ What you learned

- Almost all code lives in **`src/`**, organized by **layer** (UI vs data vs database) and
  by **feature** (one folder per screen).
- Key layers, top to bottom: `features/` & `components/` (UI) → `hooks/`/`contexts/` (glue)
  → `repositories/` (middlemen) → `storage/` (the real database).
- Supporting folders: `models/` (data shapes), `theme/`, `constants/`, `utils/`,
  `services/`, `charts/`.
- The **"change X → look here"** table is your shortcut to finding things.

➡️ **Next:** [Guide 4: How the app starts](./04-how-the-app-starts.md) — follow the code
from the moment you open the page.
