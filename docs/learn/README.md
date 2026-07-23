# Learn This Project — A Beginner's Guide 👋

Welcome! You told us you're brand new to frontend development, and that's perfectly
fine. This folder is a **guided tour of a real, working app** — the Expense Tracker.
Instead of teaching you frontend in the abstract, we're going to read the *actual code*
in this project, line by line, and explain what every piece does and **why** it's there.

Think of it like learning to cook by standing next to a chef in a real kitchen, rather
than reading a recipe book alone. Everything you see here is really running in the app.

> **You don't need to memorize anything.** Read at your own pace. If a section feels
> heavy, that's normal — you only need the *gist* the first time around.

---

## What is this app?

A **Personal Expense Tracker**: you type in what you spent (item, amount, date,
category, payment method), and it shows you totals, charts, and trends. The twist is
that it runs **entirely in your web browser** — there's no server, no login, and no
internet needed. Your data lives on your own device. We'll explain how that magic works.

---

## Quick start — run it on your computer

You'll need [Node.js](https://nodejs.org/) installed. Then, in a terminal, from the
project's top folder:

```bash
npm install     # download the tools the project needs (only needed once)
npm run dev      # start the app in "development" mode
```

The terminal will print a local address like `http://localhost:5173/`. Open that in your
browser and you'll see the app. Leave `npm run dev` running while you explore — when you
change a file, the browser updates automatically.

Other useful commands (you'll meet them again later):

```bash
npm run typecheck   # check the code for type mistakes, without running it
npm run build        # produce the final, optimized version for hosting
npm run preview      # preview that final version locally
```

---

## The learning path

Read these **in order**. Each one builds on the last. The 🟢 / 🟡 tags tell you how
challenging a guide is.

| # | Guide | What you'll learn | Level |
|---|-------|-------------------|-------|
| 1 | [What is this app?](./01-what-is-this-app.md) | The idea of an offline, browser-only app and a tour of every screen | 🟢 easy |
| 2 | [The tech stack](./02-the-tech-stack.md) | Every main tool (React, TypeScript, Vite, MUI…) explained with analogies | 🟢 easy |
| 3 | [Project structure](./03-project-structure.md) | What every folder in `src/` is for, plus a "where do I change X?" map | 🟢 easy |
| 4 | [How the app starts](./04-how-the-app-starts.md) | The boot sequence from `index.html` to a page on screen | 🟡 medium |
| 5 | [The data layer](./05-the-data-layer.md) | Models, the in-browser database, and the "repository" idea (the heart of the app) | 🟡 medium |
| 6 | [State & data fetching](./06-state-and-data-fetching.md) | What "state" is, and how TanStack Query loads and caches data | 🟡 medium |
| 7 | [Forms & validation](./07-forms-and-validation.md) | How the Add/Edit form captures and checks what you type | 🟡 medium |
| 8 | [Feature walkthrough: adding an expense](./08-feature-walkthrough-adding-an-expense.md) | ONE complete action traced end-to-end (the capstone!) | 🟡 medium |
| 9 | [Theming & UI building blocks](./09-theming-and-ui-building-blocks.md) | Material UI, light/dark themes, and the reusable layout & feedback components | 🟢 easy |
| 10 | [Charts & analytics](./10-charts-and-analytics.md) | How raw numbers become pie/bar/line charts | 🟡 medium |
| 11 | [Glossary](./11-glossary.md) | Plain-English definitions of every term used in these guides | 🟢 easy |
| 12 | [Try it yourself: add a feature](./12-try-it-yourself-add-a-feature.md) | A hands-on recipe to add a small feature yourself | 🟡 medium |

---

## How to use these guides

- **Keep the code open next to you.** Every guide names real files like
  `src/models/expense.ts`. Open them and follow along — that's where the learning happens.
- **Try the app while you read.** Click around. Add a fake expense. Switch to dark mode.
  Seeing the behavior makes the code click.
- **Peek at the [Glossary](./11-glossary.md) any time** a word is unfamiliar.
- **Don't rush.** Understanding one guide well beats skimming five.

---

## Coming soon 🚧

The app has a few areas that are still being built. We're not documenting them yet
because they may still change, but here's what's on the way:

- **PWA (Progressive Web App)** — making the app installable and fully usable offline.
- **Testing** — automated checks that the app works correctly.
- **Deployment** — publishing the app to the internet (e.g. GitHub Pages).

Once those settle down, we'll add guides for them here.

➡️ **Start with [Guide 1: What is this app?](./01-what-is-this-app.md)**
