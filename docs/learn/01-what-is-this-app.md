# 1. What Is This App? 🟢

Before we look at any code, let's understand **what** we're building and **why** it's
put together the way it is. Once the big picture is clear, the code makes far more sense.

---

## The idea in one sentence

> It's a notebook for your spending that lives inside your web browser.

You add expenses — "Coffee, $4.50, today, Food category, paid with Cash" — and the app
adds up your totals, draws charts, and helps you see where your money goes.

---

## The unusual part: it has no server

Most apps you use (Instagram, Gmail, your bank's website) work like this: your phone or
laptop is a **client** that talks over the internet to a **server** — a powerful computer
somewhere else that stores everyone's data. You log in, and your data comes down from
that server.

This app is different. **There is no server and no login.** Everything happens on *your*
device, inside the browser tab.

Let's define two terms you'll see a lot:

- **Offline-first** — the app is designed to work *without* an internet connection. The
  internet is optional, not required.
- **Browser-only** (or *client-side only*) — all the code runs in your browser; there's
  no "other computer" involved once the page has loaded.

### So where does the data go?

Your browser has a small built-in database called **IndexedDB**. Think of it as a private
filing cabinet that lives inside your browser, tied to this one website. When you add an
expense, the app writes it into that cabinet. When you reopen the app tomorrow, it reads
your expenses back out. Nothing ever leaves your computer.

```mermaid
flowchart LR
    You([You]) -->|type an expense| App[Expense Tracker<br/>running in your browser]
    App -->|save| DB[(IndexedDB<br/>your browser's filing cabinet)]
    DB -->|read back later| App
    App -->|totals & charts| You
```

We'll dig into IndexedDB in [Guide 5: The data layer](./05-the-data-layer.md). For now,
just hold onto the picture: **your data stays with you.**

### Why build it this way?

- **Privacy.** Your spending is nobody's business but yours. It literally never gets sent
  anywhere.
- **Simplicity.** No servers to run, no accounts to manage, no monthly hosting bills.
- **Speed.** Reading from a local database is instant — no waiting for the network.
- **Easy to host.** Because it's "just files," it can be placed on any simple web host.

The trade-off: your data is tied to *this browser on this device*. That's why the app has
an **Export / Import** feature (in Settings) so you can back your data up to a file and
move it elsewhere.

---

## How to run it yourself

If you haven't already, open a terminal in the project folder and run:

```bash
npm install   # one-time setup: downloads the project's tools
npm run dev    # starts the app
```

Then open the local address it prints (usually `http://localhost:5173/`). We covered this
in the [main index](./README.md#quick-start--run-it-on-your-computer), but it's worth
having the app open in front of you as you read the rest of this tour.

---

## A tour of the screens

The navigation menu on the left has **five** entries (on phones, tap the ☰ menu icon at the
top). Two more screens — Categories and Payment Methods — live *inside* Settings as tabs,
because they're configuration rather than places you visit daily.

### 🏠 Dashboard
The home screen — "your spending at a glance." It shows:
- Four **stat cards**: how much you spent Today, This Week, This Month, and This Year.
- Quick facts like your average spend per day, your largest single expense, and your top
  category and payment method this month.
- A **bar chart** of your top spending categories, an **area chart** of the last 30 days,
  and a **cumulative** chart showing your running total over those 30 days.
- A list of your most recent expenses.

*(File: `src/features/dashboard/pages/DashboardPage.tsx`)*

### 🧾 Expenses
The full list of everything you've spent. Here you can:
- **Add** a new expense (there's also a "+ Add Expense" button in the top bar, available
  from every screen).
- **Search, filter, and sort** — by text, date range, category, payment method, price, or
  whether an expense counts towards your analysis.
- **View, edit, duplicate, or delete** any expense.
- Page through your expenses if you have a lot of them.

An expense records the item, amount, date, category and payment method, and optionally a
**quantity + unit** ("2 kg"), a **store** ("Publix"), and notes.

*(File: `src/features/expenses/pages/ExpensesPage.tsx`)*

### 📊 Analytics
A deeper look at your spending. Pick a date range and optional filters (categories, payment
methods, **stores**), and the app draws:
- Pie charts of spending by category and by payment method.
- Bar charts of the same totals, plus your top 12 items.
- A "spending over time" line chart you can group by day / week / month / year, and a
  running-total ("cumulative") version of it.

Every chart is **clickable**: click a slice, a bar or a point and a dialog opens showing the
individual expenses behind it. That's covered in
[Guide 14](./14-drilldown-and-skip-analysis.md).

*(File: `src/features/analytics/pages/AnalyticsPage.tsx`)*

### 🧮 Item Grid
Your expenses laid out like a paper shopping ledger: one **row per item**, one **column per
date**, with quantity and price in each cell, totals down the right, and a daily total along
the bottom. You browse a week or a month at a time with ◀ ▶ arrows, and can export exactly
what you see to a spreadsheet. See [Guide 13](./13-the-item-grid.md).

*(File: `src/features/grid/pages/ExpenseGridPage.tsx`)*

### ⚙️ Settings
Tune the app to your taste. The **General** tab has:
- **Appearance**: Light / Dark / System theme.
- **Regional**: currency (30 options), decimal precision, and date format.
- **Defaults**: pre-fill new expenses with a favorite category / payment method.
- **Backup & restore**: export your data to CSV or JSON, or import it back.
- **Danger zone**: clear all expenses, or reset the whole app to factory defaults.

The other two tabs are:

- **🏷️ Categories** — your spending "buckets" (Food, Rent, Transport…). The app comes
  pre-loaded with 15 sensible defaults, and you can add your own, each with a **color** and
  an **icon**. You can't delete a category that's still used by an expense (the app protects
  you from breaking your data).
  *(File: `src/features/categories/pages/CategoriesPage.tsx`)*
- **💳 Payment Methods** — how you paid (Cash, Credit Card, Apple Pay…). Comes with 9
  defaults and works just like Categories.
  *(File: `src/features/paymentMethods/pages/PaymentMethodsPage.tsx`)*

*(Files: `src/features/settings/pages/SettingsLayout.tsx` and `SettingsPage.tsx`)*

---

## ✅ What you learned

- This is a **personal expense tracker** that runs **entirely in your browser** — no
  server, no login, no internet required.
- Your data is saved locally in **IndexedDB**, a database built into your browser.
- The benefits are privacy, speed, and simplicity; the trade-off is that data is tied to
  your browser (so there's a backup/export feature).
- Five screens live in the menu — **Dashboard, Expenses, Analytics, Item Grid, Settings** —
  and **Categories** and **Payment Methods** are tabs inside Settings. Each screen lives in
  its own folder under `src/features/`.

➡️ **Next:** [Guide 2: The tech stack](./02-the-tech-stack.md) — meet the tools that make
all of this possible.
