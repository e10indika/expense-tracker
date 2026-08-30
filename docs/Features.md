# Features

A screen-by-screen reference of what the app does today, with the files behind each
behaviour. For the reasoning behind the structure see [Architecture](./Architecture.md);
for the aggregation internals see [Analytics & Drill-down](./Analytics.md).

Navigation (`NavDrawer`) has five entries: **Dashboard**, **Expenses**, **Analytics**,
**Item Grid**, **Settings**. Categories and Payment Methods are tabs inside Settings.

---

## The expense record

An expense (`src/models/expense.ts`) has:

| Field | Required | Notes |
| --- | --- | --- |
| `item` | ✅ | 1–200 chars. Autocompletes from previously used items. |
| `amount` | ✅ | Positive. Entered as digits and scaled by the saved decimal precision, so `450` keystrokes become `4.50`. |
| `date` | ✅ | Stored as `yyyy-MM-dd` text so it sorts and compares lexicographically. |
| `categoryId` | ✅ | Foreign key → Category. |
| `paymentMethodId` | ✅ | Foreign key → PaymentMethod. |
| `qty` | — | Positive number, e.g. `1.5`. |
| `unit` | — | Free text, ≤20 chars, suggested from `constants/units.ts` (`kg`, `l`, `pack`, `dozen`, …). |
| `store` | — | Free text, ≤120 chars, autocompletes from previously used stores. |
| `notes` | — | ≤1000 chars. |
| `excludeFromAnalysis` | — | When `true` the expense is kept as a record but ignored by every aggregate. |
| `isOneTime` | — | When `true` this is a one-off/non-recurring purchase. It still counts toward every total, but is called out as a separate "one-time" figure. |

Validation lives in one Zod schema (`expenseInputSchema`) that also produces the form's
TypeScript type, so the rules and the types can never drift apart.

### Skip from analysis

Some transactions should be recorded but not counted — a reimbursed purchase, a transfer
between your own accounts, a one-off outlier that would distort your averages. Turning
**Include in analysis** off in the expense form (or clicking the 🚫 action in the expenses
table) sets `excludeFromAnalysis`.

Skipped expenses:

- **stay** in the Expenses list (flagged with a "Skipped" chip) and in the Dashboard's
  "Recent expenses" list, because those are record views;
- are **left out** of Analytics, every Dashboard total/average/chart, and the Item Grid,
  because those are aggregate views;
- survive CSV export/import (`Skip Analysis` column — import accepts `yes`, `true` or `1`)
  and JSON backup/restore.

The Expenses filter bar has an **Analysis** dropdown (`All transactions` / `In analysis` /
`Skipped`) so you can audit what you have excluded.

**Admin override.** Settings → Analysis has an **Include excluded transactions in analysis**
switch (`includeExcludedInAnalysis`). Turning it on makes every aggregate (Analytics, the
Dashboard, the Item Grid) count skipped expenses as if they weren't skipped — without touching
any individual transaction's `excludeFromAnalysis` flag or its "Skipped" chip. Turning it back
off instantly restores the normal skip behaviour. Handy for a one-off "what does my real total
look like" check without un-skipping every transaction by hand.

### One-time transactions

Some purchases are real spending but not part of your normal pattern — a big appliance, an
annual renewal, a one-off gift. Turning **One-time transaction** on in the expense form flags
`isOneTime`.

Unlike Skip Analysis, a one-time expense is **not** removed from anything — it still counts
toward every Dashboard/Analytics total. Instead:

- the Expenses table and the Dashboard's "Recent expenses" list show a "One-time" chip;
- each Dashboard spend card (Today/This Week/This Month/This Year) adds an "incl. $X one-time"
  line whenever that period has any;
- the Analytics summary card adds a "One-time spend" tile for the selected filter/date range;
- it survives CSV export/import (`One-time` column — import accepts `yes`, `true` or `1`) and
  JSON backup/restore.

---

## 🏠 Dashboard (`/`)

`src/features/dashboard/pages/DashboardPage.tsx`

- **Four spend cards** — Today, This Week, This Month, This Year, each with a total, an
  expense count, and an "incl. $X one-time" line when the period includes any one-time expenses.
- **Four metric cards** — average per day this month (based on days elapsed), your largest
  expense ever (click to open its details), the top category this month, and the most-used
  payment method this month.
- **Top categories** — horizontal bar chart of this month's five biggest categories.
- **Expense trend** — 30-day area chart, gap-filled so quiet days show as zero.
- **Cumulative spend** — running total across the same 30 days.
- **Recent expenses** — the five most recent records, clickable to view details.
- **Quick Add Expense** in the header; a friendly empty state with a call to action when
  there is nothing recorded yet.

Everything on this screen comes from one `getDashboardStats()` call, so a single query
populates the whole page.

---

## 🧾 Expenses (`/expenses`)

`src/features/expenses/pages/ExpensesPage.tsx`

**Table columns:** Date · Item (+ "Skipped" chip) · Store · Category · Amount · Qty
(with unit) · Payment Method · Actions.

**Row actions:** toggle analysis inclusion, view, edit, duplicate, delete (with a
confirmation dialog).

**Search** is debounced (300 ms) and matches item, notes, store, category name and
payment-method name.

**Filters** (collapsible behind a badge-counted button on small screens):

| Filter | Options |
| --- | --- |
| Date range | All time, Today, Yesterday, Last 7 days, Last 30 days, Current month, Current year, Custom range |
| Categories | multi-select with chips |
| Payment methods | multi-select with chips |
| Analysis | All transactions / In analysis / Skipped |
| Price | min and/or max |

**Sort:** Newest, Oldest, Highest price, Lowest price, Alphabetical, Category, Payment
method.

Active filters render as removable chips with a "Clear all" button. Filtering, sorting and
paging (25/50/100 rows) all happen in the repository, so only the current page is held in
memory.

The Add/Edit/Duplicate/View dialogs are provided app-wide by `ExpenseDialogProvider`, which
is why the "+ Add Expense" button in the top bar works from any screen.

---

## 📊 Analytics (`/analytics`)

`src/features/analytics/pages/AnalyticsPage.tsx`

**Filter bar** (`AnalyticsFilterBar`):

- Date range preset — Last 7 days, Last 30 days, This week, This month, This year, Custom.
- **Categories**, **Payment methods** and **Stores** multi-selects, all built from the same
  reusable `MultiSelectFilter` (checkboxes, icons, chip summary, and a "Select all" row that
  toggles everything). Store options come from `suggestValues()`, so the list is whatever
  stores you have actually typed.
- Trend granularity toggle — day / week / month / year.

**Summary card:** total spend, expense count, a "One-time spend" tile when the range includes
any, and the resolved date range.

**Charts:**

| Chart | Type |
| --- | --- |
| Expense by category | donut + clickable legend |
| Expense by payment method | donut + clickable legend |
| Totals by category | horizontal bars |
| Totals by payment method | horizontal bars |
| Top 12 items | horizontal bars |
| Spending over time | line, at the chosen granularity |
| Cumulative spend | area, running total |
| Monthly totals | vertical bars, always monthly |

Every chart element is clickable and opens the drill-down dialog. Changing any filter
control re-runs only the affected queries, and previous data stays on screen while the new
data loads instead of blinking empty.

---

## 🔎 Drill-down (from any chart or grid row)

`src/features/drilldown/components/DrilldownDialog.tsx`

Clicking a pie slice, legend row, bar, trend point or Item Grid row opens a dialog scoped
to that selection **inside the host screen's current filters**. Four selection kinds are
supported: category, payment method, item and time period.

The dialog shows:

- a chip naming the selection kind, the label, and the effective date range (a period
  selection narrows the range to just that bucket);
- stats — total, expense count, average, largest, and total quantity when any of the
  expenses carry one;
- an **Amount / Qty** toggle, shown only when at least one matching expense has a quantity;
- a per-period chart plus a cumulative chart, at a granularity chosen automatically from
  the span of the range;
- the matching expenses as a list — click any row to open its full details.

---

## 🧮 Item Grid (`/grid`)

`src/features/grid/pages/ExpenseGridPage.tsx`

A pivot of **items (rows) × dates (columns)** — the shape of a paper shopping ledger.

- Each date column splits into **Qty** and **Price** sub-columns. A cell's unit is shown
  only when every expense contributing to that cell shares the same one.
- Row totals on the right, **Daily Total** row at the bottom, grand total in the corner.
- Only dates that actually have expenses become columns, so the table stays narrow.
- The item column is sticky while you scroll horizontally; the header is sticky vertically.
- **Period navigation:** Weekly / Monthly / Custom range, with ◀ ▶ arrows that step one
  period at a time (a custom range shifts by its own length) and a **Today** button to jump
  back.
- **Export CSV** writes exactly the matrix you see, including both header rows and the
  Daily Total footer.
- Click any item row to drill down into that item for the visible period.

Because the grid is an aggregate view, expenses marked "skip analysis" are excluded.

An item row is prefixed with ⚡ when any expense behind it in the visible period is flagged
`isOneTime` (hover the item name for a tooltip, and see the legend below the summary stats).

---

## ⚙️ Settings (`/settings`)

`src/features/settings/pages/` — a `SettingsLayout` shell with three tabs.

### General

- **Appearance** — Light / Dark / System. The choice is saved to both `localStorage` (so the
  right theme paints immediately on the next visit) and settings (so it travels in a backup).
- **Regional & format** — 30 currencies (picking one adopts its natural decimal precision),
  decimal precision 0–3, and six date-format presets with a live preview of today.
- **Defaults** — pre-select a category and payment method for new expenses.
- **Analysis** — the "Include excluded transactions in analysis" admin override described
  above.
- **Backup & restore** —
  - *Export CSV* — one row per expense: Date, Purchase Item, Category, Amount, Qty, Unit,
    Payment Method, Store, Notes, One-time, Skip Analysis.
  - *Export JSON* — a full backup (expenses, categories, payment methods, settings).
  - *Import…* — a `.csv` **appends** expenses; a `.json` backup **replaces everything**
    after a confirmation dialog. Either way you get a summary dialog with counts of imported
    rows, skipped rows, newly created categories/payment methods, and per-row reasons.
- **Danger zone** — clear all expenses, or reset the app to factory defaults. Both are
  behind confirmation dialogs.

CSV import is deliberately forgiving: it accepts several date formats and column aliases,
strips currency symbols from amounts, creates unknown categories/payment methods on the fly
(falling back to "Other" when a name is blank), and skips only the rows it genuinely cannot
read — reporting each one instead of failing the whole file.

### Categories

15 defaults are seeded on first run. Full CRUD with a color picker and icon picker,
case-insensitive duplicate prevention, and delete protection while a category is still used
by an expense.

### Payment Methods

9 defaults are seeded on first run. Same behaviour as Categories, with an optional color.

---

## Cross-cutting behaviour

- **PWA** — installable, offline-capable, and self-updating; a prompt appears when a new
  version is ready (`PWAUpdatePrompt`). The service worker is active only in built output,
  not during `npm run dev`.
- **Responsive** — the navigation drawer is permanent on wide screens and a temporary
  slide-out behind ☰ on phones; filter bars collapse; the grid and tables scroll
  horizontally.
- **Feedback is standardised** — `LoadingState`, `EmptyState`, `ErrorState` (with retry) and
  `ConfirmDialog`, plus one app-wide snackbar via `useSnackbar().notify(...)`.
- **Money is never floated carelessly** — all sums go through `sumMoney`, which adds in
  whole minor units and divides back, so totals match to the cent.
- **Your data never leaves the device** — everything lives in your browser's IndexedDB;
  only the static app is deployed.
