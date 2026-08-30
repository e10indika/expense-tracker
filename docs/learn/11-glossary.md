# 11. Glossary 🟢

A quick, plain-English reference for every technical term used across these guides. Skim it
now, and come back whenever a word trips you up. Terms are alphabetical.

---

**Aggregation** — Combining many records into a few summary numbers (e.g. turning 500
expenses into "Food: $320, Rent: $1200"). In this app, done inside the `AnalyticsRepository`.
See [Guide 10](./10-charts-and-analytics.md).

**Async / asynchronous** — Describes work that doesn't finish instantly (like reading a
database). Async functions return a Promise and are used with `await`. See
[Guide 6](./06-state-and-data-fetching.md).

**Autocomplete (`freeSolo`)** — An input that suggests values you've used before while still
letting you type something new. The Item, Store and Unit fields work this way; suggestions
come from `suggestValues()`. See [Guide 7](./07-forms-and-validation.md).

**`await`** — A keyword that pauses an async function until a Promise is ready, then
continues with the result. Only usable inside an `async` function.

**BaseEntity** — The shared shape every stored record has in this app: `id`, `createdAt`,
`updatedAt`. Other models (Expense, Category…) extend it. See
[Guide 5](./05-the-data-layer.md).

**Bucket (time bucket)** — One period in a time-based chart (a day, ISO week, month or year)
together with its total and count. Every bucket has a canonical **bucket key**
(`2026-07-30`, `2026-07`, `2026`). Built by `bucketize` in `src/utils/timeBuckets.ts`. See
[Guide 10](./10-charts-and-analytics.md).

**Bundler** — A tool that gathers all your code files and packages them into a small number
of optimized files a browser can load efficiently. Vite acts as this app's bundler.

**Cache** — A stored copy of data kept close at hand so you don't have to re-fetch it every
time. TanStack Query maintains the app's cache. See [Guide 6](./06-state-and-data-fetching.md).

**Callback** — A function you hand to something else to be called later (e.g. `onClick` is
given a callback to run when a button is clicked).

**Component** — A reusable piece of user interface, written as a function that returns UI.
The building block of React. See [Guide 2](./02-the-tech-stack.md).

**Compound index** — A database index built on two fields together (e.g. `[date+categoryId]`),
speeding up queries that filter on both at once. See [Guide 5](./05-the-data-layer.md).

**Context** — A React feature for sharing one value with every nested component without
passing it down by hand. Used here for repositories, theme, snackbars, and the expense
dialog. See [Guide 4](./04-how-the-app-starts.md).

**Controlled input** — A form input whose value is owned by your code's state (not the
browser). Every keystroke updates the state, which updates the input. See
[Guide 7](./07-forms-and-validation.md).

**CRUD** — **C**reate, **R**ead, **U**pdate, **D**elete: the four basic data operations
every repository supports. See [Guide 5](./05-the-data-layer.md).

**Cumulative** — A running total: each point adds the previous points to itself, so the line
only ever climbs. Produced by `cumulate(...)`. See [Guide 10](./10-charts-and-analytics.md).

**Debounce** — Waiting until someone stops typing before acting, instead of reacting to every
keystroke. The expense search waits 300 ms so it doesn't run a query per letter.

**Dexie** — A friendly wrapper library around IndexedDB that makes reading/writing the
browser database pleasant. See [Guide 5](./05-the-data-layer.md).

**Discriminated union** — A type that is "one of several shapes", where a shared field (here
`kind`) says which shape you have. `DrilldownSelection` is one; TypeScript then guarantees
you handle every case. See [Guide 14](./14-drilldown-and-skip-analysis.md).

**Drill-down** — Clicking a summary (a pie slice, a bar, a grid row) to see the individual
records behind it. See [Guide 14](./14-drilldown-and-skip-analysis.md).

**Effective theme** — The actual light-or-dark look currently shown, after resolving a
"system" choice against your OS preference. See [Guide 9](./09-theming-and-ui-building-blocks.md).

**Entry point** — The very first file that runs when the app starts. Here it's `main.tsx`.
See [Guide 4](./04-how-the-app-starts.md).

**Epoch milliseconds** — A way to store a moment in time as the number of milliseconds since
1 January 1970. The app stores `createdAt`/`updatedAt` this way.

**Foreign key** — A field that references another record by its ID (e.g. an expense's
`categoryId` points to a category). See [Guide 5](./05-the-data-layer.md).

**Gap filling** — Emitting a zero-valued bucket for periods with no data, so a trend line
stays continuous instead of skipping quiet days. See
[Guide 10](./10-charts-and-analytics.md).

**Granularity** — The size of the period a chart groups by: day, week, month or year. You
pick it on Analytics; the drill-down derives it from the range with `granularityForSpan`.

**Hook** — A special function whose name starts with `use`, letting a component tap into
React features (like state) or shared logic. Examples: `useState`, `useQuery`,
`useRepositories`. See [Guide 6](./06-state-and-data-fetching.md).

**IndexedDB** — The database built into every web browser. This app stores all your data
here, so nothing is sent to a server. See [Guide 1](./01-what-is-this-app.md) and
[Guide 5](./05-the-data-layer.md).

**Index (database)** — A pre-sorted lookup the database keeps so it can find or sort records
quickly, like the index at the back of a book. Fields *not* listed in `stores({...})` are
still saved — they just can't be searched quickly. See [Guide 5](./05-the-data-layer.md).

**Index route** — The default child route of a parent, shown when the address matches the
parent exactly (`/settings` → the General tab). See [Guide 4](./04-how-the-app-starts.md).

**Idempotent** — Safe to run multiple times with the same result; running it again changes
nothing. The app's `ensureSeeded()` is idempotent. See [Guide 5](./05-the-data-layer.md).

**Interface** — A TypeScript description of an object's shape (its fields and their types),
or of what a class must be able to do (a contract). Holds no data itself. See
[Guide 5](./05-the-data-layer.md).

**Invalidation** — Telling TanStack Query "this cached data is now stale — refetch it."
This is what makes the UI refresh itself after a change. See
[Guide 6](./06-state-and-data-fetching.md).

**ISO week** — A week that always starts on Monday, per the ISO-8601 standard. Weekly buckets
and the Item Grid's weekly period both use it, so "this week" never depends on locale.

**JSX / TSX** — The HTML-like syntax written directly inside JavaScript/TypeScript to
describe UI (`<Button>Save</Button>`). JSX in a `.jsx` file; TSX in a `.tsx` (TypeScript)
file. See [Guide 2](./02-the-tech-stack.md).

**Lazy loading** — Delaying the download of a screen's code until you actually visit it, so
the app starts faster. Done with React's `lazy(...)`. See [Guide 4](./04-how-the-app-starts.md).

**localStorage** — A simple browser store for small key-value strings that persist between
visits. The app uses it to remember your theme choice instantly. See
[Guide 9](./09-theming-and-ui-building-blocks.md).

**Map** — A JavaScript collection of key → value pairs with fast lookup (e.g. category ID →
category object). Used for aggregation and quick lookups.

**Material UI (MUI)** — A library of ready-made, styled UI components (buttons, cards,
dialogs…). See [Guide 2](./02-the-tech-stack.md) and [Guide 9](./09-theming-and-ui-building-blocks.md).

**Migration (database)** — Changing the database's shape (usually adding an index) by bumping
`this.version(...)` in `storage/db.ts`. Adding a plain stored field needs **no** migration.
See [Guide 5](./05-the-data-layer.md).

**Minor units** — The smallest whole unit of a currency (cents for dollars). The app sums
money in minor units to dodge floating-point errors, and the Amount field types in them.
See [Guide 10](./10-charts-and-analytics.md).

**Model** — A description of a kind of data (its fields and types), written as a TypeScript
interface, often paired with a Zod schema. Lives in `src/models/`. See
[Guide 5](./05-the-data-layer.md).

**Mutation** — A TanStack Query tool for *changing* data (create/update/delete), as opposed
to a query which reads. Created with `useMutation`. See [Guide 6](./06-state-and-data-fetching.md).

**Outlet** — The placeholder where React Router renders a child route inside a parent layout.
`AppLayout` has one for every screen; `SettingsLayout` has a second one for its tabs. See
[Guide 4](./04-how-the-app-starts.md).

**Pivot table** — A table where one field becomes the rows, another becomes the columns, and
the cells hold the summarised values. The Item Grid pivots items against dates. See
[Guide 13](./13-the-item-grid.md).

**Primary key** — The unique identifier for a record (the `id` field). No two records share
it. Marked `&id` in Dexie. See [Guide 5](./05-the-data-layer.md).

**Prop** — Short for "property": an input you pass to a component to configure it (like
`<Button variant="contained">` — `variant` is a prop). See [Guide 2](./02-the-tech-stack.md).

**Provider** — A component that makes a capability available to every component nested
inside it (via context). The app nests several. See [Guide 4](./04-how-the-app-starts.md).

**Promise** — A placeholder for a value that will be ready later ("I'll give you the data
soon"). Returned by async work; awaited with `await`. See [Guide 6](./06-state-and-data-fetching.md).

**PWA (Progressive Web App)** — A website that can be installed like an app and works
offline, thanks to a **service worker**. See [Deployment](../Deployment.md).

**Query** — A TanStack Query tool for *reading* data. Created with `useQuery`; gives you
`data`, `isLoading`, `isError`, etc. Pass `enabled: false` to define a query without running
it yet. See [Guide 6](./06-state-and-data-fetching.md).

**Query key** — A unique label (an array) that identifies a piece of cached data. Keys are
hierarchical, which powers invalidation. Defined in `src/lib/queryKeys.ts`. See
[Guide 6](./06-state-and-data-fetching.md).

**React** — The library for building the app's UI from components. See
[Guide 2](./02-the-tech-stack.md).

**React Hook Form** — A library that manages form state (what you typed, errors, submit)
efficiently. See [Guide 7](./07-forms-and-validation.md).

**React Router** — The library that shows different screens based on the browser address,
without full page reloads. See [Guide 4](./04-how-the-app-starts.md).

**Recharts** — A charting library that turns arrays of numbers into pie/bar/line charts.
See [Guide 10](./10-charts-and-analytics.md).

**Repository** — An object whose only job is to read/write one kind of data, hiding the
storage details from the UI (the "librarian"). Has an interface (contract) and a Dexie
implementation. See [Guide 5](./05-the-data-layer.md).

**Responsive** — UI that adapts its layout to the screen size (phone vs laptop). MUI
breakpoints like `{ xs, md }` express this. See [Guide 9](./09-theming-and-ui-building-blocks.md).

**Schema** — A set of validation rules describing what valid data looks like. Written with
Zod in this app. See [Guide 5](./05-the-data-layer.md) and [Guide 7](./07-forms-and-validation.md).

**Seeding** — Filling the database with starter data (default categories, payment methods,
settings) on first run. See [Guide 5](./05-the-data-layer.md).

**Sentinel value** — A deliberately weird value used as a marker rather than real data, like
`'__select_all__'` for the "Select all" row in a filter dropdown. It's chosen so it can never
collide with a genuine value, and is intercepted before it reaches the data. See
[Guide 10](./10-charts-and-analytics.md).

**Service worker** — A script the browser keeps running in the background to serve cached
files, which is what lets the app open with no network. Generated by `vite-plugin-pwa` and
active only in the built app, not in `npm run dev`.

**Single-page app (SPA)** — A web app that loads one page and then swaps content with
JavaScript, instead of loading new pages from a server. See [Guide 2](./02-the-tech-stack.md).

**Skip from analysis** — Marking an expense so it stays a record but is left out of every
total, average and chart (`excludeFromAnalysis`). See
[Guide 14](./14-drilldown-and-skip-analysis.md).

**Snackbar** — A brief pop-up notification (e.g. "Expense added ✅") that slides up from the
bottom. Provided by `SnackbarProvider`. See [Guide 9](./09-theming-and-ui-building-blocks.md).

**State** — Data that can change over time and, when it changes, causes the screen to
re-draw. See [Guide 6](./06-state-and-data-fetching.md).

**Stale** — Cached data that may no longer match the source of truth and should be
refetched. Invalidation marks data stale. See [Guide 6](./06-state-and-data-fetching.md).

**TanStack Query** — The library that fetches, caches, and refreshes data, handling loading
/ error states for you. See [Guide 6](./06-state-and-data-fetching.md).

**Transaction** — A group of database operations that all succeed together or all fail
together, preventing half-finished states. See [Guide 5](./05-the-data-layer.md).

**Transpile** — To translate code from one form to another the browser understands (e.g.
TypeScript/JSX → plain JavaScript). Vite does this. See [Guide 2](./02-the-tech-stack.md).

**Type** — A label describing what kind of value something is (string, number, an Expense…).
TypeScript checks these while you write code. See [Guide 2](./02-the-tech-stack.md).

**TypeScript** — JavaScript plus a type-checking safety layer. Files end in `.ts` / `.tsx`.
See [Guide 2](./02-the-tech-stack.md).

**Vite** — The tool that runs the app in development and packages it for release; also
transpiles and bundles the code. See [Guide 2](./02-the-tech-stack.md).

**Vitest** — The test runner used here (`npm run test`). Repository tests run against
`fake-indexeddb`, an in-memory stand-in for the browser database.

**Zod** — A validation library: you write a schema of rules, and it checks data against
them. See [Guide 7](./07-forms-and-validation.md).

➡️ **Next:** [Guide 12: Try it yourself](./12-try-it-yourself-add-a-feature.md) — put it all
into practice by adding a small feature.
