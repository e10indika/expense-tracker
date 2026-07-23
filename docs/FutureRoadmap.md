# Future Roadmap

This document describes where the app can go next. The current release (v1) is a
complete, offline-first, browser-only expense tracker with **no backend**. The
architecture was built so that the biggest future step — adding a real backend —
requires **no changes to the UI**.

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
records, becomes a fast server-side `GROUP BY`.

---

## Product features

### Sync & accounts
- **User accounts / auth** so data follows you across devices.
- **Cloud sync** with offline-first conflict resolution (the local IndexedDB
  becomes an offline cache in front of the API).
- **Shared/household budgets** with multiple contributors.

### Budgeting
- **Monthly budgets per category** with progress bars and over-budget alerts.
- **Savings goals** and goal tracking.
- **Recurring / scheduled expenses** (rent, subscriptions) auto-created on a cadence.

### Richer expenses
- **Tags** (in addition to a single category) for flexible grouping.
- **Attachments / receipts** with optional on-device OCR to prefill amount & date.
- **Split expenses** and **refunds / negative adjustments**.
- **Multi-currency** entries with historical FX conversion to a base currency.

### Insight & output
- **Scheduled reports** and **PDF / spreadsheet export** of summaries.
- **Comparison views** (this month vs last month, year over year).
- **Reminders / notifications** (via the service worker's Push API) for budgets.

### Experience
- **Internationalization (i18n)** and right-to-left layout support.
- **Keyboard-first power mode** and a command palette for quick add.
- **Onboarding tour** for first-time users.

---

## Technical hardening

| Area | Improvement |
| --- | --- |
| Money precision | Store amounts as **integer minor units** (cents) instead of floats to eliminate any rounding drift. |
| Large lists | Add **row virtualization** (TanStack Virtual) to the expenses table for buttery scrolling at 100k+ rows (server pagination already keeps memory bounded). |
| Testing | Add **end-to-end tests** (Playwright) and gate merges on the existing Vitest suite in CI (already wired into the deploy workflow). |
| Observability | Optional, privacy-respecting **error tracking** and Web Vitals reporting. |
| Accessibility | A formal **a11y audit** (axe) and keyboard/screen-reader passes. |
| Performance | **Bundle analysis** in CI and budgets to catch regressions; preload critical chunks. |
| Data safety | **Automatic periodic local backups** and an "undo delete" window. |

---

## Suggested next steps (in order)

1. **Table virtualization** — biggest UX win for power users, no backend needed.
2. **Budgets per category** — high-value feature entirely doable client-side.
3. **Tags + attachments** — extend the expense model and forms.
4. **REST repositories + auth** — the gateway to sync and multi-device.
5. **E2E tests in CI** — lock in quality before the surface area grows.

None of these require rewriting existing screens — they extend the model,
add a repository method, or swap the repository implementation.
