# Deployment

Status (2026-12-03): the waitlist is on GitHub Pages, the database is on Supabase (free tier, East US), the sync runs on GitHub Actions, and the app is on Vercel (Hobby) at https://texascivic.org. The former address, https://civictexas-seven.vercel.app, redirects there. Every hosting service is on a free tier.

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

Keep all connection strings secret. The admin (`postgres`) strings are only for migrations and this script, and never go into GitHub or Vercel. Resetting the admin password in Supabase ends open database sessions. A running sync reconnects on its own and carries on. They go only in server-side settings, never in the repository or in `NEXT_PUBLIC_*` variables.

## 3. Scheduled synchronization (GitHub Actions)

1. Store `INGEST_DATABASE_URL` (the restricted sync login) as a repository secret named `DATABASE_URL`. Through **Settings → Secrets and variables → Actions → New repository secret**, or:

   ```bash
   gh secret set DATABASE_URL --repo rockysahooart/civictexas
   ```

   The command asks for the value, so it doesn't end up in your shell history.
2. Optional: add the repository variable `SYNC_SESSIONS` (space-separated, default `90R`).
3. Optional: add the secret `OPEN_STATES_API_KEY` (free: sign up at https://open.pluralpolicy.com and create an API key). It is used only for manual `enrich --votes` review runs. The scheduled sync no longer imports Open States votes (see `docs/architecture.md`). Member party and district need no key. The workflow uses its own `GITHUB_TOKEN` to read the public Open States people repository.
3. Load the sample once: **Actions → Sync legislative data → Run workflow** with session `89R`, mode `sample`, then again with `90R`.
4. Load the whole current session in batches with mode `full`, raising `limit` each time. The sync skips bills it already has, so repeating a run is safe.
5. From then on, the schedule runs an incremental sync every 6 hours. Edit the cron in `.github/workflows/sync.yml` to change that. Until the secret exists, the scheduled runs exit early without doing anything.

## 4. Web app (Vercel, Hobby plan)

1. At https://vercel.com, choose **Add New → Project** and import `rockysahooart/civictexas`.
2. Set **Root Directory** to `web`. Vercel detects the framework as Next.js.
3. Add the environment variables:
   - `DATABASE_URL`: `WEB_DATABASE_URL` (the restricted web login on the transaction pooler)
   - `NEXT_PUBLIC_SITE_URL` (optional): the public origin used for canonical links, social previews, the sitemap and robots.txt. It defaults to `https://texascivic.org` (set in `web/src/config/brand.ts`), so production needs nothing; set it only for a copy served elsewhere.
4. Deploy. Production deploys come from `main`. After changing an environment variable, redeploy for it to take effect.
5. If pages show "Legislative data is unavailable", check the Vercel function logs for `[civictexas] database error code=...`. `28P01` means the password in `DATABASE_URL` is wrong or outdated.

### Custom domain

The site is served at `texascivic.org`, attached to the Vercel project under **Settings → Domains** as the production domain, with a Let's Encrypt certificate Vercel renews. The domain is registered at Name.com and uses Vercel's nameservers (`ns1.vercel-dns.com`, `ns2.vercel-dns.com`), so Vercel manages its DNS. `civictexas-seven.vercel.app` redirects to it (307). To serve `www.texascivic.org`, add it on the same page and set it to redirect to the apex; until then it has no certificate.

## 5. After deploying

- Check that `/bills` lists the synced bills and that the freshness table on `/` shows recent times.
- Confirm in Supabase that the `anon` role cannot read `ai_summaries` rows that aren't approved. The migration enforces this, and `ingestion/tests/test_sync_db.py` tests it.
- Watch `sync_runs` for `partial` or `failed` runs.

## Production verification (2026-12-03)

QA pass against https://civictexas-seven.vercel.app after merging PR #3.

| Area | Result |
| --- | --- |
| Deployment | Vercel deploy of `main` succeeded. `/`, `/bills` and bill pages return 200 with live data. |
| Database permissions | 13 checks through the Supabase poolers passed. The web login is refused direct table access, writes and role switching. As `anon` it reads bills and can file a report, but cannot read reports or unapproved summaries. The sync login cannot read reports or profiles. |
| Legislative accuracy | 8 of 8 randomly sampled records (including 89R HB 2 and SB 3) match the official TLC XML on caption, last action, action count, authors and versions. Statuses verified for signed (HB 2), vetoed (SB 3), died in conference (HB 4) and filed with the Secretary of State (HJR 1). |
| Search and filters | Bill number, keyword, session, chamber, status and topic filters, sorting, pagination and the empty state all return correct results. |
| Bill details | Official caption, status with explanation, sponsors, committee votes, action history, version text, fiscal notes, official links and sync times. |
| Freshness | Each bill shows its last sync time. A session shows a sync time on the home page only after a complete run finishes. |
| Accessibility | axe-core (WCAG 2.2 AA rules): 0 violations on 10 production routes. |
| Mobile | No horizontal scrolling at 375px. No console errors. |
| Security headers | `Content-Security-Policy: frame-ancestors 'none'; …`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` and HSTS. `X-Powered-By` removed. |
| Sync recovery | Database session killed mid-sync: the run reconnected and finished with no errors. A rerun skipped already-synced bills and created no duplicates. |
| 90R full import | Finished 2026-12-03 09:30 UTC (run 47062946813) as `partial`: 1,820 bills processed. 3 bills (HB 182, HB 903, SB 261) failed after 4 attempts each because the state's FTP server kept resetting the connection. They were synced separately at 09:31 UTC with no errors. Earlier attempts were interrupted only by two admin password resets, and no records were lost. |
| Scheduled-path sync | Incremental run on `main` (47070051821, commit `cb60ccc`, with the reconnect and resume code) succeeded: 45 changed bills checked, all current, 0 errors. |
| Final production counts | 1,835 bills (90R: 1,254 HB, 445 SB, 63 HJR, 12 SJR, 16 HCR, 2 SCR, 26 HR; 89R: 15-bill sample), 1,914 stored documents (1,873 bill texts, 41 fiscal notes), 1,873 bill versions, 4,340 official actions. |
| Website freshness | Home page shows 90R with 1,820 bills and 89R with 15 bills, each with its last successful sync time. Every bill page shows its own last sync time. |
| Waitlist | Unchanged. GitHub Pages serves only the waitlist files. |
| Error reports | Filed only through `submit_content_report()`. Limits: 5 per submitter per hour, 20 per record per day, 200 in total per hour. The target must exist. Direct inserts are refused, including through Supabase's REST API. Submitters are identified by a daily-rotating IP hash, never the raw IP. Verified on production. |

### Dependency advisories (reassessed 2026-12-03)

| Advisory | Where | Status |
| --- | --- | --- |
| `cross-spawn` command injection on Windows batch files (GHSA-ghv9-86vm-4v8m, critical) | Pulled in by the `shadcn` CLI | **Fixed**: upgraded to 7.1.2. `shadcn` moved to build-time dependencies. |
| PostCSS source-map path traversal and stringify issues (GHSA-6g55-p6wh-862q, GHSA-r28c-9q8g-f849, GHSA-fxqj-rqcc-2cmp, GHSA-qx2v-qp2m-jg93) | PostCSS 8.4.31 pinned inside Next.js 15 | **Fixed** by upgrading to Next.js 16.5 (PostCSS 8.5.x). |
| Vitest, Vite, esbuild and Tinypool advisories (2 critical, 1 high, 3 moderate; development only) | Vitest 2 test runner | **Fixed** by upgrading to Vitest 5.1 and Vite 8. `npm audit` now reports 0 vulnerabilities across all dependencies. |

### Known limitations

- A bill URL that doesn't exist (for example `/bills/89R/HB9999`) shows the not-found page but returns HTTP 200, not 404. The response starts streaming the loading state before the lookup finishes.
- The 89th Legislature has only a 15-bill sample. Party and district come from Open States, and only for members matched with certainty. House member votes come from the House Journal once each day's final journal is published. Senate member votes are not included yet. Party and district don't exist for the 90th Legislature until it convenes in January 2027.
- A session's "last successful sync" on the home page is the latest successful run of any kind for that session, including a run of a few specific bills. Each bill's own sync time is exact.
- A bill whose fetch fails in a full run is retried by the next full run, or by an incremental run when the state lists it as changed. Failures are listed in `sync_runs.errors`.
- The report submitter hash comes from the client IP, so the per-submitter limit can be evaded by rotating IPs or by calling the function directly with made-up hashes. The global hourly cap still bounds the total.
- No license chosen yet. Waitlist signups are not connected to a form service.

## Secrets checklist

| Secret | Where it lives | Never |
| --- | --- | --- |
| `DATABASE_URL` | GitHub Actions secret, Vercel env | in the repository, in `NEXT_PUBLIC_*` variables |
| `OPEN_STATES_API_KEY` (future) | GitHub Actions secret | in client code |
| `SUMMARY_API_KEY` (future) | where summaries are generated (not the web app) | in client code |
| Waitlist subscriber emails | the form service only | anywhere in this repository |
