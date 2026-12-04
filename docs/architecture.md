# Architecture

Status: proof of concept, verified locally on 2026-11-26. CI (clean GitHub runners) passes. Nothing below is deployed yet except the waitlist.

## Data flow

```mermaid
flowchart LR
    TLC["Texas Legislative Council<br/>bulk files (FTP)<br/>official source"]
    subgraph Ingestion["ingestion/ (Python)"]
        P["TlcFtpProvider<br/>list, fetch, validate"]
        N["Normalize<br/>status, versions, votes"]
    end
    DB[("PostgreSQL / Supabase<br/>supabase/migrations")]
    S["summarization/ (Python)<br/>generate, validate, review"]
    W["web/ (Next.js)<br/>reads as anon role"]
    U["Public"]

    TLC --> P --> N --> DB
    DB -- current official text --> S
    S -- pending_review summaries --> DB
    DB -- RLS: public data + approved summaries --> W --> U
    U -- reports (anon insert) --> W --> DB
```

## Components

| Directory | What it does |
| --- | --- |
| `index.html`, `styles.css`, `script.js`, `assets/` | The public waitlist, served by GitHub Pages. Unchanged by the application. `.github/workflows/pages.yml` publishes only these files. |
| `supabase/migrations/` | Schema, indexes, triggers and row-level security. Plain SQL, compatible with the Supabase CLI. |
| `supabase/local/supabase_shim.sql` | Local development only. Recreates Supabase's `auth.uid()` and roles on plain PostgreSQL. |
| `ingestion/` | Python 3.9+ package `civictexas_ingest`. Provider interface, the official TLC provider, status mapping, text extraction, sync orchestration. Only runtime dependency: `psycopg`. |
| `summarization/` | Python package `civictexas_summarize`. Structured summary schema, prompt, provider interface, citation validator, review workflow, evaluation dataset. No model provider is configured. |
| `web/` | Next.js 16 (App Router, Turbopack builds), React 19, TypeScript, Tailwind CSS 4. Server components query PostgreSQL directly. Interface components follow the Administrative Modernism design system ([design-system.md](design-system.md)); Help Mode is described in [help-mode.md](help-mode.md) and error and empty states in [system-states.md](system-states.md). |
| `.github/workflows/` | `ci.yml` (tests, lint, build), `sync.yml` (scheduled incremental sync, inactive until a `DATABASE_URL` secret exists) and `pages.yml` (deploys the waitlist only). |

## Key design decisions

**Official records are authoritative.** The only implemented provider reads the Texas Legislative Council's bulk files, which the Council publishes for automated users. Third-party sources plug into the same `LegislativeProvider` interface (`ingestion/civictexas_ingest/providers/base.py`) and are marked `is_authoritative = false`. See [data-sources.md](data-sources.md).

**Bill identity is session-scoped.** `bills` is unique on `(session_id, bill_type, bill_number)`. URLs are `/bills/{session}/{billId}`, e.g. `/bills/89R/HB2`.

**Official text is never overwritten.** Each download of a document is hashed. Unchanged content is not stored again. Changed content becomes a new `source_documents` row with `supersedes_id`, the old row is kept with `is_current = false`, and a trigger blocks edits to stored content.

**Status is derived, not guessed.** `ingestion/civictexas_ingest/status.py` maps the official action history to a normalized status with explicit rules, including the cases that are easy to get wrong:

- second-reading steps ("Passed to engrossment") are not final passage
- clerical steps ("Reported engrossed") are not committee reports
- a bill amended by the second chamber has not passed until the first chamber concurs or both adopt a conference report (89R HB 4 is a real test case)
- bills that hadn't finished when a session ended are shown as not passed
- unmatched histories are `unknown`

The web app, Python pipeline and database constraint share one status list, and a test checks they match.

**Facts, AI explanations and community content are separated** in separate tables (`bills` and related; `ai_summaries`; `comments`, `content_reports`) and in separate parts of the page. Community tables never feed the others. There are no popularity columns.

**Row-level security is the access model.** Public legislative tables are readable by `anon`, with no write policies. `ai_summaries` are visible to the public only when `review_status = 'approved'`. Users can read and change only their own saved bills and profile (but not their role). Anyone can file a report without an account. The web app runs every query inside a transaction that does `set local role anon`, so it gets exactly the public view even though it connects with a privileged connection string.

**Freshness is shown, not implied.** Every bill stores `source_updated_at` (from the source) and `last_synced_at` (when we last confirmed it). Pages show both and warn when the latest check (the later of the bill's own sync and its session's last successful check) is older than `COVERAGE.staleAfterHours` (6) in `web/src/config/coverage.ts`; sessions that ended more than 30 days ago are final and never marked stale. Syncs run every three hours; a separate freshness watchdog (`.github/workflows/watchdog.yml`) starts catch-up syncs and opens an alert issue after six hours without success. See `docs/operations.md`. Every run is logged in `sync_runs` with counts and per-bill errors. `sync_state` keeps the incremental cursor, which only advances when every bill in the run succeeded.

**Help Mode is server-rendered and switched by CSS.** A cookie sets `data-help` on `<html>` during server rendering; help content is always in the HTML and hidden by CSS when off. Switching flips one attribute, so it can't reset a search, refetch data or cause a hydration mismatch. All explanations come from one reviewed, cited registry (`web/src/lib/help/registry.ts`). See [help-mode.md](help-mode.md).

**Legislative figures are computed from the record, never assumed.** `web/src/lib/legislature.ts` holds pure functions for seat layout, vote classification, outcomes and thresholds, each tied to a cited rule; it returns null rather than guess. `/legislature` shows chamber composition from member terms; bill pages draw each House record vote from the House Journal member list. See [design-system.md](design-system.md#legislative-figures).

**Generated explanations have a separate, labeled slot.** `web/src/lib/explanations.ts` and `ExplanationFrame` define how a future reviewed explanation is shown: cited, with provenance and uncertainties, visibly apart from official text. No model is connected.

## Ingestion details

| Requirement | Implementation |
| --- | --- |
| Retrieval | `Fetcher` (stdlib `urllib`, works for `ftp://` and `https://`) |
| Pagination | Directory listings per range folder (`HB00100_HB00199`), each one page of up to 100 bills |
| Validation | `parse_bill_xml` rejects wrong root elements, unknown bill identifiers, missing captions, bad dates and mismatched bills |
| Normalization | `NormalizedBill` dataclasses, provider-neutral |
| Duplicate prevention | Natural keys with `on conflict`, plus a content hash per bill record and per document |
| Incremental sync | `history.xml` change index plus a cursor in `sync_state` |
| Rate limiting | At least `INGEST_REQUEST_INTERVAL_SECONDS` between requests (default 1s) |
| Retries | Exponential backoff with jitter for transient errors. Missing files (404 / FTP 550) are not retried. |
| Error logging | Per-bill errors in `sync_runs.errors`. One bad record doesn't stop the run. |
| Connection recovery | If the database drops the connection (restart, password reset, pooler failover), the run reconnects with backoff (up to 5 times) and retries the current bill. |
| Resumable full runs | Full runs skip bills confirmed within the last 6 hours (`--resume-hours`), so a restarted run continues where it stopped. |
| Interrupted runs | A run left `running` by a killed job is marked `failed` when the next run for that session starts (after 4 hours, longer than the job timeout). |
| Attribution | `data_sources` table, shown on every bill page |
| Version detection | `bill_versions` from the history XML, plus a content hash per document snapshot |
| Configurable frequency | Cron in `sync.yml` and `SYNC_MIN_INTERVAL_MINUTES` |

## Supplementary data (Open States)

`civictexas_ingest enrich` adds data the official files lack. It never edits official rows.

| Data | Source | Storage | Rules |
| --- | --- | --- | --- |
| Member party and district | [openstates/people](https://github.com/openstates/people) (CC0), read only when its Texas data changes | `legislator_terms`, one row per member per Legislature | Matched to official display names by exact surname, then alternate names, then first name or nickname. Ambiguous names are left unmatched rather than guessed. Never shown for a Legislature the member wasn't serving in. |
| Member-level floor votes from Open States (**off**; House votes now come from the House Journal, below) | Open States API v3 (`OPEN_STATES_API_KEY`, sent as a header) | `votes` rows with `source_id = 'open_states'`, plus `vote_records` | Not run by the scheduled sync. The December 2026 check against the official journals failed (see below). The code remains for manual review runs. |

## Floor votes from the House Journal (official)

`civictexas_ingest enrich --journal-votes` runs after each scheduled sync.

| Step | Rule |
| --- | --- |
| Which votes | Official House record votes from the TLC history (`votes` rows with `source_id = 'tlc_ftp'` and `source_reference` like `RV#303`) that have no journal counts yet. Finished votes are not fetched again: a final journal doesn't change. |
| Finding the vote | The day file dated on or before the vote's date (binary search on day numbers), then the previous day file for sittings that ran past midnight. Matched by record number, which is unique in a session. Pages are cached per run, with 1 request per second and `Retry-After` honored. A network failure or rate limit stops the run, and the next run resumes. |
| Counts | Written onto the official vote row: yeas, nays and present not voting as printed, and absent = "Absent" + "Absent, Excused" names. `counts_source_id = 'tx_house_journal'` and `source_url` = the day file. A TLC re-sync updates only date and motion, so the counts survive. |
| Member votes | `vote_records` rows (`source_id = 'tx_house_journal'`), one per name **as the journal prints it** ("Bell, C.", "Mr. Speaker"). Stored only when every list's length equals the printed total and no name appears twice. Otherwise the counts are kept, the list is withheld, and a warning goes to `sync_runs.notes`. |
| Linking names | A journal name links to a legislator only when it matches exactly one House member with a term in that Legislature (exact surname, or surname plus initial). Unmatched names stay unlinked and are shown without party or district. Nothing is guessed. |
| Not yet published | Votes whose final journal isn't online yet are listed in the run notes and retried next run. |

Verification (December 2026, 89R sample): all 148 House record votes were found. Every list added up to the printed totals, and every vote listed 150 members (150 distinct names). 147 members linked to a legislator; "Garcia Hernandez" and "Harrison" have no term data in the sample, and "Mr. Speaker" is kept as printed. The run took 32 page fetches and about 30 seconds. Senate votes are not included (see the roadmap).

### Open States vote import: safeguards and findings

- **Session ids:** Open States names Texas regular sessions `81`–`88` without a suffix but `89R`, `90R` from the 89th Legislature on. Called sessions use the TLC code (`891`).
- **Rate limits:** Open States publishes no limits. The fetcher waits one second between requests, honors `Retry-After` on HTTP 429 (capped at 5 minutes), and raises `RateLimitedError` if the limit persists. The run then stops, and the next run resumes with the bills left over.
- **Authentication:** the key travels only in the `X-API-KEY` header, never in URLs or errors. A 401 or 403 stops the run at once as `failed`.
- **Missing bills:** a 404 is recorded as "not in Open States," not as an error.
- **Data checks before storing:** a voter listed twice with different choices is omitted and reported. Totals that disagree with the member list are reported, and the bill page says so.
- **Findings (89R sample, 10 bills, 105 vote events, 5,904 member entries):** yea and nay totals matched the journals on the votes checked. For example, HB 2 Record 303 was 142–5 in both, and the Senate's 31–0 also matched. However, 32 events had no member list and 36 had lists that disagreed with their totals. 274 entries could not be matched to a member. Many of them were not names at all, such as truncated names ("Hernande", "Olcot") and journal headings ("Absent", "Excused", "Present"). Absences were missing from the totals: Record 303 shows 0 absent instead of 3. One House vote was also filed under the Senate as 122–13. The import was removed from production the same day. Official records were untouched.

## Deviations from the proposed stack

| Proposed | Implemented | Why |
| --- | --- | --- |
| Supabase client for data access | Direct PostgreSQL from server components (`postgres` driver), as `anon` | Full-text ranking and multi-filter queries are simpler in SQL, and RLS still applies. Works with Supabase's connection pooler. Supabase Auth will use `@supabase/ssr` when accounts are added. |
| Supabase for local development | Plain PostgreSQL 16 plus a small shim | The Supabase CLI needs Docker, which isn't required now. The migrations are unchanged and work on Supabase. |
| shadcn/ui throughout | Own components in the Administrative Modernism design system (Phase 3; shadcn removed). Native `<select>` for filters. | A records-office look needs few, plain components; native selects work without JavaScript inside a GET search form and are more accessible on mobile. |
