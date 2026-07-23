# 9. Theming & UI Building Blocks 🟢

So far we've focused on data and logic. This guide is about the *look and feel*: how the
app gets its consistent appearance, its light/dark theme, and the reusable pieces that
appear on every screen.

---

## Material UI in 60 seconds

As we saw in [Guide 2](./02-the-tech-stack.md), **Material UI (MUI)** gives you ready-made
components. You import them and use them like HTML tags:

```tsx
import { Button, Card, Typography } from '@mui/material';

<Card>
  <Typography variant="h6">Hello</Typography>
  <Button variant="contained">Click me</Button>
</Card>
```

Two MUI habits you'll see everywhere in this app:

- **The `sx` prop** — a quick way to add styles to any MUI component:
  ```tsx
  <Box sx={{ display: 'flex', gap: 2, mt: 1 }}>...</Box>
  ```
  Here `mt: 1` means "margin-top of 1 spacing unit" (MUI's spacing unit is 8 pixels, so
  `mt: 1` = 8px). Using these units instead of raw pixels keeps spacing consistent.
- **`variant` and other props** — MUI components take props to change how they look:
  `<Button variant="contained">` (filled) vs `variant="outlined"` (bordered).

You don't need to memorize MUI. When you need a component, search the
[MUI docs](https://mui.com/) — but for learning this app, just recognize the pattern.

---

## The theme: colors, fonts, and shape

A **theme** is a central definition of the app's colors, fonts, spacing, and rounded-corner
style. Defining it once means every component looks consistent, and you can restyle the
whole app from one place.

The theme is built in `src/theme/theme.ts`:

```ts
export const createAppTheme = (mode: 'light' | 'dark'): Theme => {
  const theme = createTheme({
    palette: palettes[mode],
    typography,
    shape: { borderRadius: 12 },
  });
  return createTheme(theme, { components: { /* per-component overrides */ } });
};
```

It combines three ingredients:

- **`palette`** (`src/theme/palette.ts`) — the colors. There are two palettes, `light` and
  `dark`. Each defines a `primary` color (the indigo `#4F46E5` you see on buttons),
  `secondary`, plus `success`/`error`/`warning` colors and background/text colors tuned for
  that mode.
- **`typography`** (`src/theme/typography.ts`) — the fonts and text sizes (headings, body
  text, captions), using the "Inter" font.
- **`shape: { borderRadius: 12 }`** — how rounded corners are by default.

The second `createTheme(theme, { components: {...} })` applies **component overrides** —
house rules like "all Cards have a subtle border and rounded corners" and "Buttons have no
drop shadow." That's why the app looks cohesive without styling each card individually.

---

## Light / Dark / System theme

The app supports three theme modes: **Light**, **Dark**, and **System** (follow your
operating system's setting). This is handled by `ThemeModeProvider`
(`src/app/providers/ThemeModeProvider.tsx`) — one of the providers from
[Guide 4](./04-how-the-app-starts.md).

Here's the essence of how it decides the *effective* look:

```ts
const [mode, setModeState] = useState<ThemeMode>(readStoredMode);   // 'light' | 'dark' | 'system'
const [systemDark, setSystemDark] = useState<boolean>(prefersDark);

const effective: 'light' | 'dark' =
  mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;

const theme = useMemo(() => createAppTheme(effective), [effective]);
```

Reading this:

- `mode` is your *choice* (light / dark / system). If it's `'system'`, the app checks
  whether your OS prefers dark (`systemDark`) and resolves to the right one. That resolved
  value is `effective`.
- `createAppTheme(effective)` builds the matching theme.
- `useMemo(..., [effective])` means the theme is only rebuilt when `effective` actually
  changes — a small performance nicety.

It then wraps everything in MUI's `ThemeProvider` so all components pick up the theme:

```tsx
<ThemeProvider theme={theme}>
  <CssBaseline enableColorScheme />
  {children}
</ThemeProvider>
```

`<CssBaseline />` resets browser default styling for a clean, consistent starting point.

### Where your choice is saved

Your theme choice is persisted in **two** places, which is a nice detail:

- **`localStorage`** (a simple browser key-value store) — so the correct theme shows
  *instantly* on the next visit, even before the database has loaded.
- **The settings database** — so it travels with your data (e.g. in a backup).

The provider keeps both in sync. Switching the theme calls `setMode`, which updates the
state *and* saves to settings via a mutation:

```ts
const setMode = useCallback((next: ThemeMode) => {
  setModeState(next);
  updateSettings.mutate({ themeMode: next });
}, [updateSettings]);
```

You can change the theme two ways: the toggle button in the top bar (which cycles
light → dark → system) or the buttons in Settings.

---

## The layout: the frame on every screen

Three reusable components form the app's frame. We met them in
[Guide 4](./04-how-the-app-starts.md); here's what each contributes.

### `AppLayout` — the overall shell
(`src/components/layout/AppLayout.tsx`) Arranges the top bar, the side navigation, and the
content area, and handles the page-switch animation. It's **responsive**: it renders the
navigation drawer in two ways —

```tsx
<Drawer variant="temporary" ... sx={{ display: { xs: 'block', md: 'none' } }}>  {/* phones */}
<Drawer variant="permanent" ... sx={{ display: { xs: 'none', md: 'block' } }}>  {/* wide screens */}
```

The `{ xs: ..., md: ... }` object is MUI's **responsive breakpoints**: `xs` = extra-small
(phones), `md` = medium and up (laptops). So on phones the menu is a slide-out drawer
behind the ☰ button; on laptops it's always visible on the left.

### `NavDrawer` — the navigation menu
(`src/components/layout/NavDrawer.tsx`) The list of links: Dashboard, Expenses, Categories,
Payment Methods, Analytics, Settings. It highlights the current page by checking the
address against each link's path. Each item is a router `Link`, so clicking it changes the
screen without a full reload.

### `PageContainer` — the padded page wrapper
(`src/components/layout/PageContainer.tsx`) Every screen wraps its content in this. It gives
a consistent title, optional subtitle, an optional actions slot (e.g. an "Add" button), and
uniform padding:

```tsx
<PageContainer title="Expenses" subtitle="Record and review what you spend" actions={addButton}>
  {/* the page's content */}
</PageContainer>
```

This is why every screen has the same tidy header layout — it's defined once, here.

---

## Feedback components: how the app talks back

Users need to know what's happening: is it loading? empty? broken? did my action work?
These live in `src/components/feedback/` and are used on nearly every screen.

- **`LoadingState`** — a centered spinner with an optional label ("Loading expenses…").
  Shown while a query is loading.
- **`EmptyState`** — a friendly "there's nothing here yet" message with an icon and often a
  call-to-action button (e.g. "Add your first expense"). Shown when a list is empty.
- **`ErrorState`** — a "Something went wrong" panel with a **Try again** button. Shown when
  a query fails. It also doubles as the router's crash screen (`RouteErrorBoundary`).
- **`ConfirmDialog`** — a reusable "Are you sure?" popup used before destructive actions
  like deleting an expense or resetting the app. It supports a `destructive` flag that turns
  the confirm button red:

  ```tsx
  <ConfirmDialog
    open={confirmTarget !== null}
    title="Delete expense"
    message={`Delete "${confirmTarget?.item}"? This can't be undone.`}
    confirmLabel="Delete"
    destructive
    onConfirm={handleConfirmDelete}
    onCancel={() => setConfirmTarget(null)}
  />
  ```

You can see the typical pattern in almost every page: *if loading → `LoadingState`, else if
error → `ErrorState`, else if empty → `EmptyState`, else → the real content.*

### Snackbars: the little pop-up notifications

A **snackbar** is that brief message that slides up from the bottom ("Expense added ✅").
It's provided app-wide by `SnackbarProvider` (`src/app/providers/SnackbarProvider.tsx`).
Any component gets it via a hook and calls `notify`:

```ts
const { notify } = useSnackbar();
notify({ message: 'Expense added', severity: 'success' });
```

`severity` can be `success` (green), `error` (red), `warning`, or `info`. Because it's a
single shared provider, any part of the app can raise a notification without each screen
building its own.

---

## `AppIcon`: turning a name into a picture

Categories and payment methods each store an **icon key** — a short text name like
`"restaurant"` or `"credit-card"` — rather than an actual picture. `AppIcon`
(`src/components/common/AppIcon.tsx`) translates that key into a real icon:

```tsx
const ICON_MAP: Record<string, IconType> = {
  restaurant: MdRestaurant,
  grocery: MdLocalGroceryStore,
  'credit-card': MdCreditCard,
  // ...
};

export function AppIcon({ iconKey, size = 20, color }: AppIconProps) {
  const IconComponent = ICON_MAP[iconKey] ?? FALLBACK_ICON;
  return <IconComponent size={size} color={color} aria-hidden />;
}
```

- `ICON_MAP` is a lookup table from key → an icon from the `react-icons` library.
- If the key isn't found, it falls back to a default icon (so a typo never crashes the UI).
- You use it simply: `<AppIcon iconKey={category.icon} color={category.color} />`.

Why store a *name* instead of the picture? Because names are easy to save in the database,
easy to pick from a list, and safe to put in an exported backup file. The `IconPicker`
and `ColorPicker` (in `src/components/common/`) are the little grids you use to choose an
icon and color when creating a category.

---

## ✅ What you learned

- **Material UI** provides ready-made components; the **`sx` prop** adds styles and MUI
  spacing units keep things consistent.
- The **theme** (`src/theme/`) centralizes colors, fonts, and shape, with separate **light
  and dark palettes**.
- **`ThemeModeProvider`** resolves light/dark/**system** mode, rebuilds the theme, and saves
  your choice to both `localStorage` and settings.
- The reusable frame is **`AppLayout`** (responsive shell + animation), **`NavDrawer`**
  (menu), and **`PageContainer`** (page header/padding).
- Feedback is standardized: **`LoadingState`, `EmptyState`, `ErrorState`, `ConfirmDialog`**,
  and app-wide **snackbars** via `useSnackbar().notify(...)`.
- **`AppIcon`** turns a stored icon *name* into a real picture, with a safe fallback.

➡️ **Next:** [Guide 10: Charts & analytics](./10-charts-and-analytics.md) — how your numbers
turn into visuals.
