# 2. The Tech Stack 🟢

A **tech stack** is just the collection of tools a project is built with. This app uses
about a dozen of them. That might sound like a lot, but each one has a single, clear job.

We'll meet each tool with: **what it is** (in plain words, with an analogy), **why this
project uses it**, and **a tiny real example** from the code.

> Don't worry about understanding the examples fully yet — later guides explain each in
> depth. Right now we just want you to recognize the names.

You can see the full list in the project's `package.json` file under `"dependencies"`.

---

## TypeScript — the language

**What it is:** JavaScript is the programming language every web browser understands.
**TypeScript** is JavaScript with an extra safety layer: you can label what *kind* of
value each variable holds (a number, a piece of text, a date…). A tool then checks that
you never accidentally mix them up — like a spell-checker, but for code.

*Analogy:* JavaScript lets you put anything in any box. TypeScript adds labels to the
boxes ("this box only holds numbers") and warns you if you try to put a shoe in the
"numbers" box.

**Why here:** It catches silly mistakes *before* you even run the app, which is a huge
help when you're learning.

**Real example** — from `src/models/expense.ts`, describing the shape of an expense:

```ts
export interface Expense extends BaseEntity {
  item: string;        // text, e.g. "Coffee"
  amount: number;      // a number, e.g. 4.5
  date: string;        // text like "2026-07-22"
}
```

That `interface` is a **type** — a description of what an expense looks like. (More on
types in [Guide 5](./05-the-data-layer.md).)

> **File extensions:** plain TypeScript files end in `.ts`. Files that also contain UI
> markup end in `.tsx` (the "x" is for the HTML-like syntax called JSX — see React below).

---

## React — the user interface

**What it is:** **React** is a library for building user interfaces out of small,
reusable pieces called **components**. A component is a function that returns a chunk of
what you see on screen. You build big screens by snapping small components together, like
LEGO bricks.

*Analogy:* A component is like a rubber stamp. Define the "StatCard" stamp once, then
stamp it four times on the Dashboard with different labels (Today, This Week…).

**Why here:** The whole visible app is made of React components. It also makes the screen
update automatically when your data changes.

**Real example** — a component is just a function returning UI (`src/components/feedback/LoadingState.tsx`, trimmed):

```tsx
export function LoadingState({ label }: { label?: string }) {
  return (
    <Box>
      <CircularProgress />
      {label ? <Typography>{label}</Typography> : null}
    </Box>
  );
}
```

The HTML-looking stuff inside `return (...)` is called **JSX** (or TSX in a `.tsx` file).
It *looks* like HTML but it's written right inside your code.

---

## Vite — the build tool / dev server

**What it is:** **Vite** (pronounced "veet") is the tool that runs the app while you
develop it and packages it up when you're done. Browsers don't understand TypeScript or
JSX directly, so Vite **transpiles** (translates) your code into plain JavaScript the
browser can run.

*Analogy:* Vite is the kitchen. You hand it raw ingredients (your `.tsx` files) and it
serves the finished dish (a running website) — and it re-cooks instantly every time you
tweak a recipe.

**Why here:** It gives an instant live-reloading preview (`npm run dev`) and produces a
fast, optimized final build (`npm run build`).

**Real example** — `vite.config.ts` sets up a handy shortcut so `@/` always means the
`src/` folder:

```ts
resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
```

That's why imports across the app look like `import { ... } from '@/models/expense'`
instead of long `../../../` paths.

---

## Material UI (MUI) — ready-made components & styling

**What it is:** **Material UI** (imported as `@mui/material`) is a big box of
pre-designed, good-looking UI components — buttons, dialogs, cards, tables, menus — that
follow Google's "Material Design" style.

*Analogy:* Instead of sewing your own clothes, you pick from a well-made wardrobe.

**Why here:** It gives the app a polished, consistent look with very little effort, and
handles tricky things (accessibility, dark mode) for you.

**Real example** — the dashboard's stat cards use MUI's `Card`, `Typography`, etc.
(`src/features/dashboard/pages/DashboardPage.tsx`):

```tsx
<Card sx={{ height: '100%' }}>
  <CardContent>
    <Typography variant="h4">{formatValue(totals.total)}</Typography>
  </CardContent>
</Card>
```

The `sx={{ ... }}` prop is MUI's way of adding styles inline. More in
[Guide 9](./09-theming-and-ui-building-blocks.md).

---

## React Router — moving between screens

**What it is:** In a normal website, clicking a link loads a whole new page from a server.
This app is a **single-page app** — the page never fully reloads. **React Router** swaps
which component is shown based on the address bar, giving the *feel* of multiple pages.

*Analogy:* One stage, many scenes. React Router is the stage manager who changes the set
without closing the theater.

**Why here:** It powers every screen and lets each have its own web address (e.g.
`#/expenses`), including screens nested inside others (`#/settings/categories`).

**Real example** — `src/app/router.tsx` maps addresses to screens:

```tsx
{ path: ROUTES.expenses, element: <ExpensesPage /> },
{ path: ROUTES.analytics, element: <AnalyticsPage /> },
{ path: ROUTES.grid, element: <ExpenseGridPage /> },
```

Covered fully in [Guide 4](./04-how-the-app-starts.md).

---

## Dexie + IndexedDB — the in-browser database

**What it is:** **IndexedDB** is the database built into every browser. Its raw controls
are clunky, so this app uses **Dexie**, a friendly wrapper that makes reading and writing
data pleasant.

*Analogy:* IndexedDB is a powerful but fiddly machine with hundreds of levers. Dexie is a
simple remote control for it.

**Why here:** It's how the app remembers your expenses without any server.

**Real example** — `src/storage/db.ts` declares the database's "tables":

```ts
this.version(1).stores({
  expenses: '&id, date, categoryId, ...',
  categories: '&id, &nameLower, ...',
});
```

The full story is in [Guide 5](./05-the-data-layer.md).

---

## TanStack Query — loading & caching data

**What it is:** **TanStack Query** (also called React Query) manages *fetching* data and
remembering it. It runs your data request, stores the result, hands it to your components,
and re-runs it when the data changes — all while tracking "is it loading?" and "did it
fail?" for you.

*Analogy:* A helpful assistant who fetches a document, keeps a copy on your desk (a
**cache**), and knows to fetch a fresh copy the moment the original is edited.

**Why here:** It removes a huge amount of manual bookkeeping around loading spinners,
errors, and keeping the screen in sync with the database.

**Real example** — `src/features/categories/hooks/useCategories.ts`:

```ts
return useQuery({
  queryKey: queryKeys.categories.all,
  queryFn: () => categories.getAll(),
});
```

All explained in [Guide 6](./06-state-and-data-fetching.md).

---

## React Hook Form — managing forms

**What it is:** Forms (typing into inputs) are surprisingly tricky. **React Hook Form**
keeps track of what the user has typed, which fields have errors, and what happens on
submit — efficiently and with little code.

*Analogy:* A clipboard that quietly records everything you write on a form and flags the
blanks you missed.

**Why here:** The Add/Edit Expense and Category forms use it.

**Real example** — `src/features/expenses/components/ExpenseFormDialog.tsx`:

```ts
const { register, handleSubmit, formState: { errors } } = useForm<ExpenseInput>({
  resolver: zodResolver(expenseInputSchema),
});
```

Explained in [Guide 7](./07-forms-and-validation.md).

---

## Zod — checking that data is valid

**What it is:** **Zod** lets you write a **schema** — a set of rules — describing what
valid data looks like ("amount must be a positive number", "item must not be empty"). It
then checks real data against those rules.

*Analogy:* A bouncer with a checklist at the door. Data that doesn't meet the rules
doesn't get in.

**Why here:** It guards every form and every imported file, so bad data can't sneak into
your database.

**Real example** — `src/models/expense.ts`:

```ts
export const expenseInputSchema = z.object({
  item: z.string().trim().min(1).max(200),
  amount: z.number().positive().finite(),
});
```

Read as: "item is text, trimmed, at least 1 and at most 200 characters; amount is a
positive, finite number." More in [Guide 7](./07-forms-and-validation.md).

---

## Recharts — drawing charts

**What it is:** **Recharts** turns arrays of numbers into pie, bar, and line charts made
of crisp SVG graphics.

*Analogy:* A graphing calculator you feed a table of numbers, and it draws the graph.

**Why here:** The Dashboard and Analytics screens use it for all their visuals.

**Real example** — `src/charts/CategoryPieChart.tsx` uses Recharts' pieces:

```tsx
<PieChart>
  <Pie data={data} dataKey="value" nameKey="label" innerRadius="55%" />
</PieChart>
```

Covered in [Guide 10](./10-charts-and-analytics.md).

---

## date-fns — working with dates

**What it is:** Dates and times are notoriously annoying to handle. **date-fns** is a
collection of small helper functions for them — "what's the start of this month?", "format
this date nicely", "add 7 days".

*Analogy:* A Swiss Army knife specifically for calendars.

**Why here:** The app constantly groups expenses by day/week/month and formats dates for
display.

**Real example** — `src/utils/date.ts`:

```ts
export const rangeThisMonth = (): DateRange => {
  const now = new Date();
  return { from: toISODate(startOfMonth(now)), to: toISODate(endOfMonth(now)) };
};
```

`startOfMonth` and `endOfMonth` come straight from date-fns.

---

## A few smaller helpers

You'll also spot these in the code — no need to study them now:

- **@tanstack/react-table** — helps build the sortable Expenses table.
- **@mui/x-date-pickers** — the calendar "date picker" popup in forms.
- **react-icons** — a large library of icons for categories and payment methods.
- **framer-motion** — the gentle fade/slide animation when you switch screens.
- **Emotion** (`@emotion/react`) — the styling engine MUI uses under the hood.
- **vite-plugin-pwa** — generates the service worker, icons and manifest that make the app
  installable and usable offline.
- **Vitest** + **React Testing Library** — run the automated tests (`npm run test`).
  `fake-indexeddb` lets the repository tests talk to a real IndexedDB API without a browser.
- **ESLint** + **Prettier** — catch suspicious code and keep formatting consistent.

> **A note on versions.** The stack moves fast: this project is on React 19, TypeScript 6,
> Vite 8, MUI 9, Zod 4 and Recharts 3. If a tutorial you find online looks different, check
> `package.json` for the version this project actually uses.

---

## ✅ What you learned

- A **tech stack** is the set of tools a project uses; each has one clear job.
- **TypeScript** adds safety labels to JavaScript; **React** builds the UI from
  **components**; **Vite** runs and packages everything.
- **Material UI** provides ready-made components; **React Router** switches screens.
- **Dexie/IndexedDB** store your data in the browser; **TanStack Query** loads and caches
  it; **React Hook Form** + **Zod** capture and validate form input.
- **Recharts** draws the charts and **date-fns** handles dates.

➡️ **Next:** [Guide 3: Project structure](./03-project-structure.md) — where all this code
lives.
