# 4. How the App Starts 🟡

When you open the app in your browser, a lot happens in a fraction of a second. In this
guide we'll walk that journey slowly, step by step, so you understand exactly how a blank
page turns into a working app.

*Analogy:* Think of starting a car. You turn the key (`index.html`), the engine cranks
(`main.tsx`), the systems power up in order (providers), and finally the dashboard lights
up and you can drive (a page appears).

---

## The boot sequence at a glance

```mermaid
flowchart TD
    A["index.html<br/>the empty page the browser loads first"] --> B["main.tsx<br/>the first code that runs"]
    B --> C["ensureSeeded()<br/>make sure the database has starter data"]
    B --> D["App.tsx<br/>the root component"]
    D --> E["AppProviders<br/>nested wrappers that set up shared services"]
    E --> F["RouterProvider<br/>picks a screen based on the address"]
    F --> G["AppLayout<br/>top bar + side menu + content area"]
    G --> H["A page, e.g. DashboardPage"]
```

Let's follow each arrow.

---

## Step 1: `index.html` — the empty stage

Every website starts with an HTML file. Here's the *entire* one
(`index.html`), and it's tiny:

```html
<body>
  <div id="root"></div>
  <script type="module" src="/src/main.tsx"></script>
</body>
```

Let's read this:

- `<div id="root"></div>` — an **empty box**. This is where the whole app will be drawn.
  Right now it's blank.
- `<script ... src="/src/main.tsx">` — this tells the browser: "go run the code in
  `main.tsx`." That code will fill the empty box.

So the HTML itself contains almost nothing. React builds everything else. This is what
"single-page app" means: one nearly-empty page that JavaScript fills in.

---

## Step 2: `main.tsx` — the ignition

This is the **entry point** — the first of *our* code to run. Here it is in full
(`src/main.tsx`):

```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from '@/App';
import { ensureSeeded } from '@/storage/seed';

void ensureSeeded().catch(console.error);

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root not found');
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

Line by line:

- `void ensureSeeded().catch(console.error);` — this makes sure the database has its
  starter data (default categories, payment methods, settings). `ensureSeeded` is
  **async** (it takes a moment, since it talks to the database), so this line kicks it off
  without waiting. If it fails, the error is logged. (More on seeding in
  [Guide 5](./05-the-data-layer.md).)
- `const container = document.getElementById('root');` — grab that empty `<div id="root">`
  from the HTML.
- `createRoot(container).render(<App />)` — this is the moment React takes over the empty
  box and draws `<App />` (and everything inside it) into it.
- `<StrictMode>` — a development-only helper from React that double-checks your code for
  common mistakes. It doesn't affect the finished app.

> **What does `<App />` mean?** That's **JSX** — writing a component as if it were an HTML
> tag. `<App />` means "render the `App` component here."

---

## Step 3: `App.tsx` — the root component

`App` is the top of the component tree — every other component lives inside it. Here it is
(`src/App.tsx`):

```tsx
export function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} />
      <PWAUpdatePrompt />
    </AppProviders>
  );
}
```

Two things happen:

1. `<AppProviders>` wraps everything (we'll unpack this next).
2. Inside it, `<RouterProvider router={router} />` is what actually shows the current
   screen. (`<PWAUpdatePrompt />` is part of the "coming soon" offline feature — ignore it
   for now.)

---

## Step 4: `AppProviders` — powering up shared services

Here's a concept you'll meet everywhere in React: the **provider**.

> A **provider** is a component that makes some capability available to *every* component
> nested inside it — without you having to pass it down by hand.

*Analogy:* A provider is like the plumbing in a building. Once water is piped into the
building, *any* room can turn on a tap. The provider "pipes in" a capability; any nested
component can "turn on the tap" to use it.

Look at `src/app/providers/AppProviders.tsx`:

```tsx
export function AppProviders({ children, repositories }: AppProvidersProps) {
  return (
    <QueryProvider>
      <RepositoryProvider value={repositories}>
        <ThemeModeProvider>
          <SnackbarProvider>
            <ExpenseDialogProvider>{children}</ExpenseDialogProvider>
          </SnackbarProvider>
        </ThemeModeProvider>
      </RepositoryProvider>
    </QueryProvider>
  );
}
```

Notice how they're **nested** — each provider wraps the next, like Russian dolls. Each one
adds a capability. From outside to inside:

| Provider | What it "pipes in" | Guide |
|----------|-------------------|-------|
| `QueryProvider` | The data cache (TanStack Query) — loads and remembers data | [6](./06-state-and-data-fetching.md) |
| `RepositoryProvider` | The repositories — the middlemen that read/write data | [5](./05-the-data-layer.md) |
| `ThemeModeProvider` | The light/dark theme and colors | [9](./09-theming-and-ui-building-blocks.md) |
| `SnackbarProvider` | Pop-up notifications ("Expense added ✅") | [9](./09-theming-and-ui-building-blocks.md) |
| `ExpenseDialogProvider` | The Add/Edit expense popup, openable from anywhere | [8](./08-feature-walkthrough-adding-an-expense.md) |

### Why does the *order* of nesting matter?

Because inner providers can *use* the ones wrapping them. For example,
`ThemeModeProvider` needs to read and save your theme choice from your settings — and
settings come through the data cache and repositories. So it must sit *inside*
`QueryProvider` and `RepositoryProvider`. You can actually see this dependency in the code
(`ThemeModeProvider.tsx`):

```tsx
const { data: persistedSettings } = useSettings();   // needs Query + Repository above it
```

The `{children}` at the very center is where the rest of the app (the router and all the
screens) gets slotted in.

---

## Step 5: `RouterProvider` + the router — picking a screen

The router decides which screen to show based on the browser's address bar. Here's the
setup (`src/app/router.tsx`, trimmed):

```tsx
export const router = createHashRouter([
  {
    element: <AppLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <DashboardPage /> },      // the "/" home screen
      { path: ROUTES.expenses, element: <ExpensesPage /> },
      { path: ROUTES.analytics, element: <AnalyticsPage /> },
      { path: ROUTES.grid, element: <ExpenseGridPage /> },
      {
        path: ROUTES.settings,                          // "/settings"
        element: <SettingsLayout />,                    // shared header + tab bar
        children: [
          { index: true, element: <SettingsPage /> },   // "/settings"
          { path: 'categories', element: <CategoriesPage /> },
          { path: 'payment-methods', element: <PaymentMethodsPage /> },
        ],
      },
      // old bookmarks still work — they bounce to the new addresses
      { path: ROUTES.legacyCategories, element: <Navigate to={ROUTES.categories} replace /> },
      { path: ROUTES.legacyPaymentMethods, element: <Navigate to={ROUTES.paymentMethods} replace /> },
      { path: '*', element: <NotFoundPage /> },          // anything else
    ],
  },
]);
```

Let's read this:

- `createHashRouter([...])` builds the router from a list of routes. "Hash" means the app's
  addresses look like `yoursite.com/#/expenses` — with a `#`. (This little detail is what
  lets the app be hosted as plain files anywhere; the browser handles everything after the
  `#` without asking a server.)
- The outer route's `element: <AppLayout />` means: *every* screen is shown inside the
  `AppLayout` frame (top bar + side menu). The specific screen fills the content area.
- `children` lists the individual screens. `index: true` is the default (the Dashboard).
- `path: '*'` is the catch-all: any unknown address shows the "page not found" screen.
- `errorElement` is a safety net: if a screen crashes, this shows a friendly error page
  instead of a blank screen.
- Notice every `path` comes from `ROUTES` (`src/constants/routes.ts`) rather than a
  hand-typed string. That's on purpose: links elsewhere in the app use the same constants,
  so a renamed address can't leave a dead link behind.

### Routes inside routes: the Settings section

Notice that `/settings` has `children` of its own. Categories and Payment Methods aren't
top-level screens — they're **configuration** screens, so they live *inside* Settings as
tabs:

| Address | What you see |
|---------|--------------|
| `/settings` | Settings header + tabs, **General** tab selected |
| `/settings/categories` | Settings header + tabs, **Categories** tab selected |
| `/settings/payment-methods` | Settings header + tabs, **Payment Methods** tab selected |

`SettingsLayout` is the parent: it draws the page title and the tab bar, then renders its
own `<Outlet />` — the spot where whichever tab you picked appears. It's the same
parent/child trick `AppLayout` uses, just one level deeper. That's why the header and tabs
stay put while only the area below them swaps as you move between tabs.

`{ index: true, element: <SettingsPage /> }` means "when the address is exactly
`/settings`, show the General tab." An **index route** is the default child of its parent.

The two `<Navigate>` entries handle the old addresses. Categories used to live at
`/categories`, so anyone with an old bookmark is sent to `/settings/categories` instead of
hitting the "page not found" screen. `replace` swaps the old address out of your browser
history, so the Back button doesn't bounce you into a redirect loop.

### A neat detail: pages load only when needed

At the top of `router.tsx`, each page is imported with `lazy(...)`:

```tsx
const DashboardPage = lazy(() => import('@/features/dashboard/pages/DashboardPage'));
```

**Lazy loading** means the code for a screen isn't downloaded until you actually visit it.
This makes the app start faster — you don't download the Analytics charts code until you
open Analytics. While a lazily-loaded page is fetching, the app shows a loading spinner
(handled by a `Suspense` boundary inside `AppLayout`). `SettingsLayout` has a second, inner
`Suspense` around its own `<Outlet />`, so switching tabs only spins the area below the
tabs — the header and tab bar stay on screen.

---

## Step 6: `AppLayout` — the frame around every screen

`AppLayout` (`src/components/layout/AppLayout.tsx`) is the consistent frame you see on
every screen: the top bar, the side navigation menu, and the content area where the actual
page appears.

The clever bit is how it shows the current page:

```tsx
<Suspense fallback={<LoadingState label="Loading…" />}>
  <AnimatePresence mode="wait">
    <motion.div key={location.pathname} /* fade + slide animation */>
      {outlet}
    </motion.div>
  </AnimatePresence>
</Suspense>
```

- `{outlet}` is a placeholder that React Router fills with the current page (Dashboard,
  Expenses, etc.). "Outlet" = "the spot where the child route renders."
- `<Suspense>` shows the `LoadingState` spinner while a lazily-loaded page downloads.
- `<AnimatePresence>` + `<motion.div>` (from framer-motion) create the gentle fade-and-
  slide effect when you switch screens. The `key={location.pathname}` tells the animation
  "the page changed, animate the transition."

The layout is also **responsive**: on wide screens the side menu is always visible; on
phones it's hidden behind the ☰ menu button. You'll see this in
[Guide 9](./09-theming-and-ui-building-blocks.md).

---

## Step 7: A page appears 🎉

Finally, the chosen page — say `DashboardPage` — renders inside the layout. It asks for
its data (through hooks and the repositories), shows a spinner while loading, then displays
your stats and charts. That data journey is the subject of the next two guides.

---

## Putting it all together

```mermaid
sequenceDiagram
    participant B as Browser
    participant H as index.html
    participant M as main.tsx
    participant A as App / Providers
    participant R as Router
    participant P as Page

    B->>H: load the page
    H->>M: run main.tsx
    M->>M: ensureSeeded() (prepare database)
    M->>A: render <App> with all providers
    A->>R: RouterProvider reads the address
    R->>P: shows the matching page inside AppLayout
    P-->>B: page fetches its data and paints the screen
```

---

## ✅ What you learned

- The browser loads a nearly-empty **`index.html`** with one `<div id="root">` and a script
  tag pointing at **`main.tsx`**.
- `main.tsx` seeds the database and hands the `root` div to React to render `<App />`.
- `App` wraps everything in **providers** — nested wrappers that "pipe in" shared
  capabilities (data cache, repositories, theme, notifications, the expense dialog). Their
  **order matters** because inner ones use outer ones.
- The **router** shows the right screen for the current address, using **hash** routing and
  **lazy loading**, all inside the shared **`AppLayout`** frame.

➡️ **Next:** [Guide 5: The data layer](./05-the-data-layer.md) — the heart of the app: how
your data is shaped, stored, and safely accessed.
