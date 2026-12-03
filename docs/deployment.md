# Deployment

Status (2026-12-03): the waitlist is on GitHub Pages, the database is on Supabase (free tier, East US), the sync runs on GitHub Actions, and the app is on Vercel (Hobby) at https://civictexas-seven.vercel.app. Every service is on a free tier.

## 1. Waitlist (already live)

The waitlist is live at https://rockysahooart.github.io/civictexas/. The **Deploy waitlist to GitHub Pages** workflow (`.github/workflows/pages.yml`) publishes only `index.html`, `styles.css`, `script.js` and `assets/`. **Settings → Pages → Source** must be set to **GitHub Actions**.

## 2. Database (Supabase, free tier)

1. Create a project at https://supabase.com. Choose the region **East US (North Virginia)**, which is close to Vercel's default region, and keep the database password.
2. Open **Connect** on the project page and copy two connection strings, replacing `[YOUR-PASSWORD]` with your password:
   - **Session pooler** (port 5432), for migrations and the sync job. The free tier's direct connection is IPv6-only, and GitHub's runners can't reach it, so use the pooler.
   - **Transaction pooler** (port 6543), for the web app on Vercel.
3. Apply the migrations in order with `psql` or the SQL editor:

   ```bash
   for f in supabase/migrations/*.sql; do psql "$SESSION_POOLER_URL" -v ON_ERROR_STOP=1 -f "$f"; done
   ```

   **Do not** run `supabase/local/supabase_shim.sql` on Supabase. It is for local PostgreSQL only. The first migration revokes Supabase's default table grants, so only the intended privileges remain.

4. Create the restricted application logins. The third migration creates two roles without login rights; this script enables login with generated passwords and writes their connection strings to the git-ignored `.env.production.local` (it needs `SUPABASE_SESSION_URL` and `SUPABASE_TRANSACTION_URL` there). Passwords are never printed.

   ```bash
   ingestion/.venv/bin/python scripts/create_prod_credentials.py
   ```

   | Login | Can do | Used by |
   | --- | --- | --- |
   | `civictexas_ingest` (session pooler) | Write legislative and sync tables only. Cannot read reports or profiles, or edit stored official text. | GitHub Actions secret `DATABASE_URL` |
   | `civictexas_web` (transaction pooler) | Nothing directly. Can only switch to the public `anon` role, so RLS applies. | Vercel `DATABASE_URL` |

   To rotate one password: `ingestion/.venv/bin/python scripts/create_prod_credentials.py civictexas_web` (or `civictexas_ingest`), then update Vercel or the GitHub secret.

Keep all connection strings secret. The admin (`postgres`) strings are only for migrations and this script, and never go into GitHub or Vercel. Resetting the admin password in Supabase ends open database sessions, including a running sync; restart the sync afterwards. They go only in server-side settings, never in the repository or in `NEXT_PUBLIC_*` variables.

## 3. Scheduled synchronization (GitHub Actions)

1. Store `INGEST_DATABASE_URL` (the restricted sync login) as a repository secret named `DATABASE_URL`. Through **Settings → Secrets and variables → Actions → New repository secret**, or:

   ```bash
   gh secret set DATABASE_URL --repo rockysahooart/civictexas
   ```

   The command asks for the value, so it doesn't end up in your shell history.
2. Optional: add the repository variable `SYNC_SESSIONS` (space-separated, default `90R`).
3. Load the sample once: **Actions → Sync legislative data → Run workflow** with session `89R`, mode `sample`, then again with `90R`.
4. Load the whole current session in batches with mode `full`, raising `limit` each time. The sync skips bills it already has, so repeating a run is safe.
5. From then on, the schedule runs an incremental sync every 6 hours. Edit the cron in `.github/workflows/sync.yml` to change that. Until the secret exists, the scheduled runs exit early without doing anything.

## 4. Web app (Vercel, Hobby plan)

1. At https://vercel.com, choose **Add New → Project** and import `rockysahooart/civictexas`.
2. Set **Root Directory** to `web`. Vercel detects the framework as Next.js.
3. Add the environment variables:
   - `DATABASE_URL`: `WEB_DATABASE_URL` (the restricted web login on the transaction pooler)
   - `NEXT_PUBLIC_STALE_AFTER_HOURS`: `48`
4. Deploy. Production deploys come from `main`. After changing an environment variable, redeploy for it to take effect.
5. If pages show "Legislative data is unavailable", check the Vercel function logs for `[civictexas] database error code=...`. `28P01` means the password in `DATABASE_URL` is wrong or outdated.

## 5. After deploying

- Check that `/bills` lists the synced bills and that the freshness table on `/` shows recent times.
- Confirm in Supabase that the `anon` role cannot read `ai_summaries` rows that aren't approved. The migration enforces this, and `ingestion/tests/test_sync_db.py` tests it.
- Watch `sync_runs` for `partial` or `failed` runs.

## Secrets checklist

| Secret | Where it lives | Never |
| --- | --- | --- |
| `DATABASE_URL` | GitHub Actions secret, Vercel env | in the repository, in `NEXT_PUBLIC_*` variables |
| `OPEN_STATES_API_KEY` (future) | GitHub Actions secret | in client code |
| `SUMMARY_API_KEY` (future) | where summaries are generated (not the web app) | in client code |
| Waitlist subscriber emails | the form service only | anywhere in this repository |
