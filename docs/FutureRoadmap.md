# Future Roadmap

> Cloudflare D1, owner-only GitHub sign-in, and private GitHub backups are now implemented.
> See [Cloud storage & backups](CloudStorage.md) for setup and current behavior.
> Browser-only descriptions below apply when `VITE_API_URL` is unset.

This document describes where the app can go next. The current release is a complete,
offline-first, browser-only expense tracker with **no backend**. The architecture was built
so that the biggest future step — adding a real backend — requires **no changes to the UI**.

---

## Shipped since the first release

These were on the wish list and are now in the app. They are listed here so the roadmap
below stays honest about what is actually left.

| Feature | Where |
| --- | --- |
| **Quantity + unit** on expenses, with a suggested unit list | `models/expense.ts`, `constants/units.ts` |
| **Store** field, with autocomplete and an Analytics store filter | `models/expense.ts`, `MultiSelectFilter` |
| **Item Grid** — items × dates pivot with per-item and daily totals, period navigation and CSV export | `features/grid/` |
| **Interactive drill-down** — click any chart element or grid row to see the expenses behind it | `features/drilldown/` |
| **Skip from analysis** — keep a record without letting it distort aggregates | `excludeFromAnalysis` + `isIncludedInAnalysis` |
| **Cumulative spend charts** on the Dashboard, Analytics and drill-down | `utils/timeBuckets.ts` (`cumulate`) |
| **Reusable multi-select filters** with select-all, icons and chip summaries | `features/analytics/components/MultiSelectFilter.tsx` |
| **Nested Settings** with Categories and Payment Methods as tabs, plus legacy redirects | `features/settings/pages/SettingsLayout.tsx` |

---

## The headline: adding a backend without touching the UI

Every screen talks to data only through **repository interfaces**, obtained from a
React context. The current implementation stores data in IndexedDB (Dexie). To go
online, you write a second implementation of the same interfaces that calls a REST
API, and swap it in at a single place.

```mermaid
flowchart TD
    UI["UI (pages, hooks)"] --> R["Repository interfaces<br/>(ExpenseRepository, CategoryRepository, …)"]
    R -.today.-> D["Dexie / IndexedDB<br/>(createDexieRepositories)"]
    R -.future.-> A["REST API client<br/>(createRestRepositories)"]
```

Concretely:

```ts
// 1. Implement the SAME interfaces against your API.
export function createRestRepositories(client: ApiClient): Repositories {
  return {
    expenses: new RestExpenseRepository(client),
    categories: new RestCategoryRepository(client),
    paymentMethods: new RestPaymentMethodRepository(client),
    settings: new RestSettingsRepository(client),
    analytics: new RestAnalyticsRepository(client), // aggregation moves server-side
  };
}

// 2. Inject them at the provider. Nothing else changes.
<RepositoryProvider value={createRestRepositories(client)}>
  <App />
</RepositoryProvider>
```

Because all repository methods are already `Promise`-based, and all reads go
through TanStack Query, the components don't care whether data comes from
IndexedDB or the network. Analytics aggregation, which today streams over local
records, becomes a fast server-side `GROUP BY` — including the newer
`byItem` and `listExpenses` methods that the drill-down relies on.

---

## Product features

### Sync & accounts
- **User accounts / auth** so data follows you across devices.
- **Cloud sync** with offline-first conflict resolution (the local IndexedDB
  becomes an offline cache in front of the API).
- **Shared/household budgets** with multiple contributors.

### Budgeting
- **Monthly budgets per category** with progress bars and over-budget alerts.
  (Skipped expenses should not count against a budget — the `isIncludedInAnalysis`
  predicate already expresses that rule.)
- **Savings goals** and goal tracking.
- **Recurring / scheduled expenses** (rent, subscriptions) auto-created on a cadence.

### Richer expenses
- **Tags** (in addition to a single category) for flexible grouping.
- **Attachments / receipts** with optional on-device OCR to prefill amount & date.
- **Split expenses** and **refunds / negative adjustments**.
- **Multi-currency** entries with historical FX conversion to a base currency.
- **Price-per-unit tracking** — `qty` and `unit` are already stored, so a "unit price"
  column and a "cheapest store for this item" view are mostly presentation work.

### Insight & output
- **Store analytics** — a by-store breakdown chart and a `store` drill-down dimension
  (the filter already exists; the breakdown does not).
- **Comparison views** (this month vs last month, year over year) on top of the existing
  bucketing helpers.
- **Scheduled reports** and **PDF / spreadsheet export** of summaries.
- **Reminders / notifications** (via the service worker's Push API) for budgets.

### Experience
- **Internationalization (i18n)** and right-to-left layout support.
- **Keyboard-first power mode** and a command palette for quick add.
- **Onboarding tour** for first-time users.
- **Editable grid cells** — type a price straight into the Item Grid instead of opening a
  form.

---

## Technical hardening

| Area | Improvement |
| --- | --- |
| Money precision | Store amounts as **integer minor units** (cents) instead of floats to eliminate any rounding drift. |
| Indexes | `store` and `excludeFromAnalysis` are stored but **not indexed**, so those filters run in memory. Indexing them means a Dexie `version(2)` bump with a migration. |
| Large lists | Add **row virtualization** (TanStack Virtual) to the expenses table for buttery scrolling at 100k+ rows (server pagination already keeps memory bounded). |
| Wide grids | The Item Grid renders every column for its period; a long custom range would benefit from **column virtualization**. |
| Testing | Add **end-to-end tests** (Playwright) and gate merges on the existing Vitest suite in CI (already wired into the deploy workflow). Unit coverage for `buildExpenseGrid`, `timeBuckets` and `selection.ts` is a cheap, high-value start. |
| Observability | Optional, privacy-respecting **error tracking** and Web Vitals reporting. |
| Accessibility | A formal **a11y audit** (axe) and keyboard/screen-reader passes — especially the clickable chart elements. |
| Performance | **Bundle analysis** in CI and budgets to catch regressions; preload critical chunks. |
| Data safety | **Automatic periodic local backups** and an "undo delete" window. |

---

## Suggested next steps (in order)

1. **Budgets per category** — high-value feature entirely doable client-side, and the
   skip-from-analysis rule is already in place to keep it honest.
2. **Store breakdown + store drill-down** — small, additive, and reuses everything the
   Analytics screen already has.
3. **Table virtualization** — biggest UX win for power users, no backend needed.
4. **Tags + attachments** — extend the expense model and forms.
5. **REST repositories + auth** — the gateway to sync and multi-device.
6. **E2E tests in CI** — lock in quality before the surface area grows.

None of these require rewriting existing screens — they extend the model,
add a repository method, or swap the repository implementation.
