# Deployment Guide

This app is a **100% static, browser-only Single Page Application**. There is no
server, database, or API to run — `npm run build` produces a folder of static
files (`dist/`) that any static host can serve. This guide focuses on the
included **GitHub Pages** deployment, which is fully automated.

---

## How it works in one picture

```mermaid
flowchart LR
    A[git push to main] --> B[GitHub Actions workflow]
    B --> C[npm ci]
    C --> D[typecheck + test]
    D --> E["npm run build<br/>(VITE_BASE_PATH = /repo-name/)"]
    E --> F[dist/ uploaded as Pages artifact]
    F --> G[Published to GitHub Pages URL]
```

The workflow lives at [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml).

---

## Prerequisites

- A GitHub account.
- This project pushed to a GitHub repository.
- Node.js **20.19+ or 22.12+** locally if you want to build/preview yourself
  (the app was developed on Node 25; the CI uses Node 22).

---

## One-time setup

### 1. Push the project to GitHub

```bash
cd expense-tracker
git init
git add .
git commit -m "Initial commit: offline-first expense tracker"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

> A `package-lock.json` is committed so CI can run `npm ci` for reproducible installs.

### 2. Enable GitHub Pages (via Actions)

In your repository on GitHub:

1. Go to **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.

That's it. There is nothing else to configure.

### 3. Trigger a deploy

The workflow runs automatically on every push to `main`. To run it by hand, go to
**Actions → Deploy to GitHub Pages → Run workflow**.

When it finishes, your app is live at:

```
https://<your-username>.github.io/<your-repo>/
```

The deployed URL is also shown on the workflow run's summary page.

---

## Why the base path is automatic

A project site on GitHub Pages is served from a **sub-path** (`/<repo-name>/`),
not the domain root. Vite needs to know this at build time so it can prefix all
asset URLs correctly. The workflow handles it for you:

```yaml
- name: Build
  run: npm run build
  env:
    VITE_BASE_PATH: /${{ github.event.repository.name }}/
```

`vite.config.ts` reads `VITE_BASE_PATH` (defaulting to `/expense-tracker/` for
local production builds). Because the value is derived from the repository name,
**renaming the repo or forking it just works** — no code changes needed.

> **Routing note:** the app uses a **hash router** (`#/expenses`, `#/settings`, …).
> This is deliberate: GitHub Pages can't do server-side URL rewrites, so a normal
> router would 404 on refresh/deep-links. Hash routing sidesteps that entirely —
> every route is served by the same `index.html`, so refresh and shared links
> always work.

---

## Building and previewing locally

```bash
npm install        # first time only
npm run dev        # dev server with hot reload  → http://localhost:5173
npm run build      # produce dist/  (defaults base to /expense-tracker/)
npm run preview     # serve the built dist/ locally to test the production build
```

To preview locally at the domain root instead of `/expense-tracker/`:

```bash
VITE_BASE_PATH=/ npm run build && npm run preview
```

---

## Progressive Web App (PWA)

Once deployed over HTTPS (GitHub Pages is HTTPS by default), the app is
**installable** and **works offline**:

- A service worker (`dist/sw.js`) precaches the app shell, so it loads without a
  network connection after the first visit.
- Browsers show an **Install** button; installed, it opens in its own window with
  the generated app icons and splash screen.
- Updates are picked up automatically; when a new version is available the app
  shows a "Reload" prompt.

> The service worker only activates on the **built** app served over HTTP(S)
> (`npm run preview` or the live site) — it is disabled during `npm run dev`.

---

## Deploying to other static hosts

Any static host works because the output is just files. Build with the correct
base path and upload `dist/`:

| Host | Base path | Notes |
| --- | --- | --- |
| Netlify / Vercel / Cloudflare Pages | `/` (root) | `VITE_BASE_PATH=/ npm run build`, publish `dist/` |
| GitHub Pages (project site) | `/<repo>/` | handled by the included workflow |
| Any web server / S3 bucket | wherever it lives | set `VITE_BASE_PATH` to the sub-path |

---

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Blank page, 404s for JS/CSS in console | `base` path doesn't match where the app is served | ensure `VITE_BASE_PATH` matches the sub-path (the workflow sets it to `/<repo>/`) |
| Page works but refresh 404s | not applicable here — hash routing avoids it | if you switched to a browser router, add a `404.html` SPA fallback |
| "Install" button missing | not served over HTTPS, or SW not registered | deploy to HTTPS (GitHub Pages is HTTPS); check `dist/sw.js` exists |
| Old version keeps loading | service worker cache | the app auto-updates; hard-refresh, or accept the in-app "Reload" prompt |
| Actions build fails on `npm ci` | `package-lock.json` not committed | commit the lockfile |

---

## What gets deployed

Only the static build output in `dist/` — HTML, JS, CSS, the web app manifest,
the service worker, and generated icons. **Your expense data never leaves your
device**: it lives in your browser's IndexedDB, not on the server.
