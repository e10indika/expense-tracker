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

**`await`** — A keyword that pauses an async function until a Promise is ready, then
continues with the result. Only usable inside an `async` function.

**BaseEntity** — The shared shape every stored record has in this app: `id`, `createdAt`,
`updatedAt`. Other models (Expense, Category…) extend it. See
[Guide 5](./05-the-data-layer.md).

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

**Dexie** — A friendly wrapper library around IndexedDB that makes reading/writing the
browser database pleasant. See [Guide 5](./05-the-data-layer.md).

**Effective theme** — The actual light-or-dark look currently shown, after resolving a
"system" choice against your OS preference. See [Guide 9](./09-theming-and-ui-building-blocks.md).

**Entry point** — The very first file that runs when the app starts. Here it's `main.tsx`.
See [Guide 4](./04-how-the-app-starts.md).

**Epoch milliseconds** — A way to store a moment in time as the number of milliseconds since
1 January 1970. The app stores `createdAt`/`updatedAt` this way.

**Foreign key** — A field that references another record by its ID (e.g. an expense's
`categoryId` points to a category). See [Guide 5](./05-the-data-layer.md).

**Hook** — A special function whose name starts with `use`, letting a component tap into
React features (like state) or shared logic. Examples: `useState`, `useQuery`,
`useRepositories`. See [Guide 6](./06-state-and-data-fetching.md).

**IndexedDB** — The database built into every web browser. This app stores all your data
here, so nothing is sent to a server. See [Guide 1](./01-what-is-this-app.md) and
[Guide 5](./05-the-data-layer.md).

**Index (database)** — A pre-sorted lookup the database keeps so it can find or sort records
quickly, like the index at the back of a book. See [Guide 5](./05-the-data-layer.md).

**Idempotent** — Safe to run multiple times with the same result; running it again changes
nothing. The app's `ensureSeeded()` is idempotent. See [Guide 5](./05-the-data-layer.md).

**Interface** — A TypeScript description of an object's shape (its fields and their types),
or of what a class must be able to do (a contract). Holds no data itself. See
[Guide 5](./05-the-data-layer.md).

**Invalidation** — Telling TanStack Query "this cached data is now stale — refetch it."
This is what makes the UI refresh itself after a change. See
[Guide 6](./06-state-and-data-fetching.md).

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

**Model** — A description of a kind of data (its fields and types), written as a TypeScript
interface, often paired with a Zod schema. Lives in `src/models/`. See
[Guide 5](./05-the-data-layer.md).

**Mutation** — A TanStack Query tool for *changing* data (create/update/delete), as opposed
to a query which reads. Created with `useMutation`. See [Guide 6](./06-state-and-data-fetching.md).

**Primary key** — The unique identifier for a record (the `id` field). No two records share
it. Marked `&id` in Dexie. See [Guide 5](./05-the-data-layer.md).

**Prop** — Short for "property": an input you pass to a component to configure it (like
`<Button variant="contained">` — `variant` is a prop). See [Guide 2](./02-the-tech-stack.md).

**Provider** — A component that makes a capability available to every component nested
inside it (via context). The app nests several. See [Guide 4](./04-how-the-app-starts.md).

**Promise** — A placeholder for a value that will be ready later ("I'll give you the data
soon"). Returned by async work; awaited with `await`. See [Guide 6](./06-state-and-data-fetching.md).

**Query** — A TanStack Query tool for *reading* data. Created with `useQuery`; gives you
`data`, `isLoading`, `isError`, etc. See [Guide 6](./06-state-and-data-fetching.md).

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

**Single-page app (SPA)** — A web app that loads one page and then swaps content with
JavaScript, instead of loading new pages from a server. See [Guide 2](./02-the-tech-stack.md).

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

**Zod** — A validation library: you write a schema of rules, and it checks data against
them. See [Guide 7](./07-forms-and-validation.md).

➡️ **Next:** [Guide 12: Try it yourself](./12-try-it-yourself-add-a-feature.md) — put it all
into practice by adding a small feature.
