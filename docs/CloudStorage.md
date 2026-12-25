# Cloud storage and private GitHub backups

The app supports a Cloudflare D1 database behind a Worker API. GitHub Pages still
hosts the frontend. GitHub OAuth signs in **one owner**, identified by their
numeric GitHub account ID. Daily JSON backups go to a **separate private repository**.

The code is ready to configure; adding it does not create or deploy cloud resources.
Use the Cloudflare Workers Free plan and GitHub Free. Do not enable paid plans,
custom domains, or add-ons. Free quotas and provider terms can change.

## 1. Create the database

Use Node 24 or newer, then run from the project root:

```sh
npm ci
npx wrangler login
npx wrangler d1 create expense-tracker --config worker/wrangler.jsonc
```

In `worker/wrangler.jsonc`, replace `REPLACE_WITH_D1_DATABASE_ID` with the ID returned
by the command. If Wrangler offers to update the binding, keep exactly one `DB`
binding. Keep the database name `expense-tracker`.

Set `APP_URL` to your frontend's full URL, including the repository path and trailing
slash, such as `https://e10indika.github.io/expense-tracker/`. Only that origin is
allowed to call the API from a browser. The callback always returns to this fixed
URL; the API accepts no user-controlled redirect destination.

## 2. Configure owner-only GitHub sign-in

Create a GitHub **OAuth App** at
<https://github.com/settings/developers>:

- Homepage URL: your `APP_URL`.
- Authorization callback URL:
  `https://expense-tracker-api.YOUR_SUBDOMAIN.workers.dev/auth/callback`.
  Your Workers subdomain is shown in the Cloudflare Workers dashboard. You can
  deploy initially, obtain the URL, and then finish this step; sign-in will fail
  closed until configured.

Set `GITHUB_CLIENT_ID` in `worker/wrangler.jsonc`. Set `ALLOWED_GITHUB_ID` to your
**numeric** GitHub ID, not your username. You can find it at
`https://api.github.com/users/YOUR_USERNAME` in the `id` field.

Store the OAuth client secret using Wrangler's interactive secret prompt:

```sh
npx wrangler secret put GITHUB_CLIENT_SECRET --config worker/wrangler.jsonc
```

The sign-in flow requests no repository scope. It uses state and PKCE, checks your
numeric account ID on every login, and exchanges GitHub's token for a seven-day
revocable app session. The frontend stores only this session in `sessionStorage`;
expense records are not persisted there. A closed tab/browser may require sign-in
again. Session hashes, not raw session tokens, are stored in D1. Sign out revokes
the current session. GitHub OAuth secrets and backup credentials stay in the Worker.

## 3. Set up the separate private backup repository

Create a **private** repository, for example `expense-tracker-backups`. Initialize
it with a README so it has a default branch. Keep this separate from the public
frontend source repository. Set `BACKUP_REPOSITORY` in `worker/wrangler.jsonc` to
`YOUR_USERNAME/expense-tracker-backups`.

Create a fine-grained personal access token at <https://github.com/settings/personal-access-tokens>:

- Repository access: **only** this backup repository.
- Repository permission: **Contents: Read and write** (Metadata read is implicit).
- Track its expiration and renew it before expiry. Organizations may require approval.

Save it with:

```sh
npx wrangler secret put BACKUP_GITHUB_TOKEN --config worker/wrangler.jsonc
```

The Worker verifies the repository is private before uploading any expense data.
Backups contain expenses, categories, payment methods, settings, IDs, and timestamps.
They exclude session records and credentials. The JSON is **not end-to-end encrypted**;
GitHub and anyone granted access to the private repository can read it.

At 03:17 UTC daily, the Worker commits `expense-tracker-backup.json` when data has
changed. Git history keeps earlier versions; these are ordinary committed files,
not expiring Actions artifacts. Unchanged backups are checked without a new commit.
The saved file SHA is checked so a removed or modified latest backup is replaced.

## 4. Migrate and deploy the API

```sh
npm run db:migrate:remote
npm run typecheck
npm test
npm run worker:check
npm run worker:deploy
```

Use the actual URL printed by Wrangler. The initial database seeds default
categories, payment methods, and settings on the first authenticated request.
Existing browser records are **never uploaded or deleted automatically**.

## 5. Connect the frontend

In the source repository's **Settings → Secrets and variables → Actions → Variables**, set:

```text
VITE_API_URL=https://expense-tracker-api.YOUR_SUBDOMAIN.workers.dev
```

This URL is public configuration, not a secret. Never put tokens or OAuth client
secrets in `VITE_*` values. The Pages workflow now requires this variable before it
will publish, preventing an accidentally browser-only production deployment.

Run the Pages workflow (or push the changes to `main` when ready). Sign in, add a
test expense, reload the page, and verify it also appears in another browser after
sign-in. In **Settings → Data storage & backups**, click **Back up to GitHub now**
and verify the JSON file exists in the private backup repository.

The Worker is deployed separately from Pages. When backend code changes, rerun
`npm run typecheck`, `npm test`, `npm run worker:check`, apply any new migrations,
and run `npm run worker:deploy`. Do not deploy UI changes that require a new API
before deploying the compatible API.

## 6. Move any surviving browser data

Open the app under its **original URL and browser profile**. In cloud mode,
**Settings → Data storage & backups → Download existing browser backup** exports
that browser's existing Dexie data. Downloading does not remove it.

Inspect the file and keep a copy. Then use the existing JSON restore control to
upload it to D1. **Restore replaces all cloud expenses, categories, payment methods,
and settings**, preserving IDs. Export your current cloud data first if it contains
anything you need. Browser data from a different origin or profile must be exported
while using that original location.

## Recovery and long-term retention

- **Recent database mistake:** D1 Free currently has seven days of Time Travel.
  Use the Cloudflare D1 dashboard or documented Time Travel commands. Revoke app
  sessions afterward if restoring a database state from before a sign-out.
- **JSON restore:** download the latest file or a previous commit's file from the
  private repository, then use Settings → JSON restore. The cloud API validates the
  complete snapshot and replaces it atomically. A failed restore leaves D1 intact.
- **Verification drill:** export current data, restore a known backup in a separate
  development database, and compare expense counts, totals, categories, and settings.
  Test periodically and after changing the backup format. Do not practice destructive
  restores against your only live copy.
- **Independent copy:** periodically download a backup to your computer and another
  location you control. GitHub account loss or repository deletion can remove access
  to the entire backup history. Two-factor authentication and saved account recovery
  codes help protect access to both providers.
- **Monitoring:** Settings shows last successful backup, most recent failure, and an
  overdue warning after 48 hours. Cloudflare records failed scheduled invocations.
  This implementation does not send email or push alerts; check the status regularly.

No hosted provider guarantees free service forever. JSON exports let you migrate
without depending on a particular database service.

## Local development

Without `VITE_API_URL`, `npm run dev` runs the original browser-only mode with a
visible storage warning. Do not use that mode as your only copy of important data.

To develop against a local Worker, create ignored `worker/.dev.vars` containing the
OAuth settings, `APP_URL="http://localhost:5173/"`, the numeric allowed owner ID,
and (only if testing real backups) the backup repository/token. Use a separate OAuth
App with callback `http://localhost:8787/auth/callback`. A separate private test backup
repository avoids overwriting production backups. Then run:

```sh
npm run db:migrate:local
npm run worker:dev
```

In ignored `.env.local`, set `VITE_API_URL=http://localhost:8787` and restart Vite.
Local D1 lives in ignored `worker/.wrangler/`; it is separate from remote D1.

## API and practical limits

All `/api/v1/*` routes require a bearer app session, including backup operations.

| Routes                                                     | Methods            | Purpose                                       |
| ---------------------------------------------------------- | ------------------ | --------------------------------------------- |
| `/session`                                                 | GET, DELETE        | Check sign-in or revoke current session       |
| `/expenses`, `/categories`, `/payment-methods`             | GET, POST, DELETE  | List, create/bulk create, or clear a resource |
| `/expenses/:id`, `/categories/:id`, `/payment-methods/:id` | GET, PATCH, DELETE | Read, edit, or delete a record                |
| `/settings`                                                | GET, PATCH, DELETE | Read, edit, or reset preferences              |
| `/snapshot`                                                | GET, PUT           | Consistent full export or atomic replacement  |
| `/backups`                                                 | POST               | Trigger a private GitHub backup               |
| `/backups/status`                                          | GET                | Inspect successful/failed backups             |

PATCH and settings reset require `If-Match` with the last-read `updatedAt` timestamp.
Concurrent changes return 409; refresh and reopen the editor before retrying. API
responses use `Cache-Control: no-store`; the PWA caches app assets, not API responses.

Cloud mode requires an internet connection and confirms success only after D1
responds. It has no offline write queue or automatic browser-storage fallback.
If a connection drops after a write reaches D1, its outcome is uncertain: reload
and check before retrying to avoid duplicate expenses.

This is a single-owner personal tracker. Read-side pagination and analytics use the
existing browser calculations over downloaded records, with concurrent fetches
coalesced. It is not designed for large shared datasets. Bulk CSV writes are sent in
chunks; if a later chunk fails, earlier confirmed chunks remain saved. JSON restore
is atomic. The current backup/restore size limit is **8 MiB**, below D1's total storage
quota. As records grow, extend the export/restore pipeline or move to incremental
backups before reaching that limit. Free Worker CPU and D1 request quotas also apply.

Current provider references:

- <https://developers.cloudflare.com/d1/platform/limits/>
- <https://developers.cloudflare.com/workers/platform/limits/>
- <https://docs.github.com/en/get-started/learning-about-github/githubs-plans>
- <https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps>
