# Operations: legislative data freshness

## Why syncs were late (December 2026)

The sync ran on GitHub Actions cron `17 */6 * * *`. Scheduled workflows are best effort:
GitHub delays or drops scheduled runs at busy times (the top of each hour is the busiest),
and in practice the six-hourly sync ran about once a day, three to four hours late. Nothing
was failing; runs simply weren't starting. The fix is a more frequent, off-peak schedule plus
an independent check that notices missed runs and starts them.

## Schedule

| Workflow | Schedule (UTC) | Does |
| --- | --- | --- |
| `sync.yml` | `37 1-22/3 * * *` (every three hours at :37) | Incremental sync of changed bills for the current sessions. |
| `watchdog.yml` | `7,41 * * * *` (twice an hour) | Reads `sync_state` and `sync_runs`; starts catch-up syncs; opens or closes the alert issue. |

Both are free GitHub Actions jobs. Neither calls a paid service: summary generation is never
triggered by a sync or by the watchdog.

## Watchdog decisions

`python -m civictexas_ingest watchdog --sessions "90R"` (logic in `ingestion/civictexas_ingest/watchdog.py`):

| Hours since last successful sync | Action |
| --- | --- |
| under 3.5 | ok |
| 3.5 to 6 | start a catch-up incremental sync (unless one is running or queued) |
| over 6 | catch-up **and** alert: an issue titled "Legislative data: no successful sync in over 6 hours", labelled `sync-alert`, which notifies the repository owner |

When a later run succeeds, the watchdog comments "Recovered" and closes the issue.

It also says *why* data looks old, so a quiet Legislature isn't reported as our failure:

- `current`: checked recently.
- `upstream_quiet`: checked recently, but the Legislature's change index (the cursor in
  `sync_state`, Central time) has no change for 36+ hours. Publication delay or a quiet period; no alert.
- `missed_schedule`: no run failed; none ran. The scheduler skipped or delayed it.
- `sync_failing`: the latest run ended `failed` or `partial`.
- `sync_stuck`: a run has been `running` longer than the 180-minute job timeout.

## Safety properties (unchanged)

- **Idempotent:** bills are upserted by natural key; repeating a sync changes nothing.
- **Checkpoints:** the incremental cursor advances only when every bill in the run succeeded;
  full runs resume from checkpoints.
- **No overlap:** `sync.yml` has a concurrency group; the watchdog also skips dispatch when a
  sync is queued or running, and its own runs share a concurrency group.
- **Read-only watchdog:** it never writes legislative data.

## On the site

- A record is "checked" at the later of its own `last_synced_at` and its session's last
  successful sync (incremental syncs touch only changed bills).
- After 6 hours without a check, bill pages, previews and summaries say so. Records from
  sessions that ended more than 30 days ago are final and never marked stale.
- `/transparency#sync` shows the live per-session status: our last check and the
  Legislature's latest published change at that check.

## Testing the alert path

Run the watchdog workflow manually with `simulate_hours_since_success` set (for example `7`).
It pretends the last success was that many hours ago, starts a real catch-up sync and opens
an alert issue prefixed "[Simulated test]". The next scheduled run sees the real state and
closes the issue.

## Limitation

The watchdog also runs on GitHub's scheduler. If GitHub Actions scheduling stops entirely,
both stop. A fully external trigger (for example a Supabase `pg_cron` job or Vercel cron calling
the GitHub API) would need a GitHub token stored in that service; that is an optional
configuration decision, not set up by default.
