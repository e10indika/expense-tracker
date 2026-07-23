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

The app has six screens. You move between them using the navigation menu on the left
(on phones, tap the ☰ menu icon at the top). Here's what each one does.

### 🏠 Dashboard
The home screen — "your spending at a glance." It shows:
- Four **stat cards**: how much you spent Today, This Week, This Month, and This Year.
- Quick facts like your average spend per day, your largest single expense, and your top
  category and payment method this month.
- A **bar chart** of your top spending categories and a **line chart** of the last 30 days.
- A list of your most recent expenses.

*(File: `src/features/dashboard/pages/DashboardPage.tsx`)*

### 🧾 Expenses
The full list of everything you've spent. Here you can:
- **Add** a new expense (there's also a "+ Add Expense" button in the top bar, available
  from every screen).
- **Search, filter, and sort** — by text, date range, category, payment method, or price.
- **View, edit, duplicate, or delete** any expense.
- Page through your expenses if you have a lot of them.

*(File: `src/features/expenses/pages/ExpensesPage.tsx`)*

### 🏷️ Categories
Your spending "buckets" — Food, Rent, Transport, and so on. The app comes pre-loaded with
15 sensible defaults, and you can add your own, each with a **color** and an **icon**. You
can't delete a category that's still being used by an expense (the app protects you from
breaking your data).

*(File: `src/features/categories/pages/CategoriesPage.tsx`)*

### 💳 Payment Methods
How you paid — Cash, Credit Card, Apple Pay, etc. Comes with 9 defaults, and works just
like Categories (add your own, pick an icon).

*(File: `src/features/paymentMethods/pages/PaymentMethodsPage.tsx`)*

### 📊 Analytics
A deeper look at your spending. Pick a date range and optional filters, and the app draws:
- Pie charts of spending by category and by payment method.
- Bar charts of the same totals.
- A "spending over time" line chart you can group by day / week / month / year.

*(File: `src/features/analytics/pages/AnalyticsPage.tsx`)*

### ⚙️ Settings
Tune the app to your taste:
- **Appearance**: Light / Dark / System theme.
- **Regional**: currency (30 options), decimal precision, and date format.
- **Defaults**: pre-fill new expenses with a favorite category / payment method.
- **Backup & restore**: export your data to CSV or JSON, or import it back.
- **Danger zone**: clear all expenses, or reset the whole app to factory defaults.

*(File: `src/features/settings/pages/SettingsPage.tsx`)*

---

## ✅ What you learned

- This is a **personal expense tracker** that runs **entirely in your browser** — no
  server, no login, no internet required.
- Your data is saved locally in **IndexedDB**, a database built into your browser.
- The benefits are privacy, speed, and simplicity; the trade-off is that data is tied to
  your browser (so there's a backup/export feature).
- The app has six screens: **Dashboard, Expenses, Categories, Payment Methods, Analytics,
  and Settings**, and each one lives in its own file under `src/features/`.

➡️ **Next:** [Guide 2: The tech stack](./02-the-tech-stack.md) — meet the tools that make
all of this possible.
