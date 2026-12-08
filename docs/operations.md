# Operations: legislative data freshness

## Why syncs were late (December 2026)

The sync ran on GitHub Actions cron `17 */6 * * *`. Scheduled workflows are best effort:
GitHub delays or drops scheduled runs at busy times (the top of each hour is the busiest),
and in practice the six-hourly sync ran about once a day, three to four hours late. Nothing
was failing; runs simply weren't starting. The fix is a more frequent, off-peak schedule plus
an independent check that notices missed runs and starts them.

## Why syncs were still late (issue #53, December 6-7, 2026)

Moving to a three-hourly off-peak cron was not enough. GitHub kept dropping most scheduled runs
for this repository, including the watchdog's own: on December 6-7 about 2 of 8 sync slots and
2 of 48 watchdog slots a day actually ran. Each time the watchdog did run it started a catch-up
sync that succeeded, but between its rare runs nothing noticed, and the alert stayed open for
hours after data was current. Nothing failed; the scheduler did not start the jobs. Events that
are not cron (`workflow_dispatch`, `workflow_run`) start reliably, so the schedule no longer
depends on cron alone.

## Schedule

| Workflow | Started by | Does |
| --- | --- | --- |
| `heartbeat.yml` | itself, with `workflow_dispatch`, every 30 minutes; cron `23 */2 * * *` and the watchdog restart it if the chain stops | Starts the watchdog, waits 30 minutes, starts the next heartbeat. Touches no data. |
| `watchdog.yml` | the heartbeat; the end of every sync (`workflow_run`); cron `7,41 * * * *` (best effort) | Reads `sync_state` and `sync_runs`; starts catch-up syncs; opens or closes the alert issue; restarts the heartbeat if none is running. |
| `sync.yml` | the watchdog when a check is due; cron `37 1-22/3 * * *` (best effort); manual dispatch | Incremental sync of changed bills for the current sessions, then the calendar's sources (committee notices, Sunset meetings, effective dates; see [calendar.md](calendar.md)). |

All are free GitHub Actions jobs (the repository is public, so minutes cost nothing). None calls
a paid service: summary generation is never triggered by a sync, the heartbeat or the watchdog.

Each trigger backs up the others: if the heartbeat chain breaks (for example a failed dispatch),
the next sync, any cron run that GitHub does deliver, or a manual run of either workflow restarts
it. Only one heartbeat runs at a time (`concurrency: heartbeat`): a new one waits for the running
one, and a newer waiting one replaces an older one. Each heartbeat confirms that the next one was
accepted and retries if GitHub fails to start it (`startup_failure`, which ended the chain once on
December 7, 2026 at 19:25 UTC until it was restarted by hand).

### External schedulers considered

A scheduler outside GitHub would remove the remaining dependence on GitHub starting anything on
its own. All of these are free at this volume, and all need the same thing: a fine-grained GitHub
token limited to this repository with "Actions: read and write", stored in that service and used
to call `POST /repos/{owner}/{repo}/actions/workflows/watchdog.yml/dispatches`. Creating that
token and the account is the owner's decision, so none is configured.

| Option | Free tier | Fit |
| --- | --- | --- |
| cron-job.org | unlimited jobs, every minute | Simplest: one HTTP POST with a header. Recommended if a second trigger is wanted. |
| Cloudflare Workers cron triggers | 100,000 requests a day | Reliable; the token lives in a Worker secret. Slightly more setup. |
| Supabase `pg_cron` + `pg_net` | included in the existing project | No new account, but puts a GitHub token in the production database; not recommended. |
| Vercel cron (Hobby) | once a day | Too infrequent to help. |
| Upstash QStash schedules | 500 messages a day | Works; another account for no gain over cron-job.org. |

Setup, if chosen: create the token (Settings > Developer settings > Fine-grained tokens; this
repository only; Actions: read and write; nothing else), then a cron-job.org job every 30 minutes
that POSTs `{"ref":"main"}` to the URL above with headers `Authorization: Bearer <token>`,
`Accept: application/vnd.github+json`. Extra watchdog runs are harmless: they only start a sync
when one is due and none is running.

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
  sync is queued or running, and its own runs share a concurrency group. The database enforces
  it too, whatever started the run: `db.claim_run` takes a transaction-scoped advisory lock and
  refuses to start a session that has a `running` run younger than `STALE_RUN_HOURS` (4). A
  refused sync exits with status 75 and the workflow skips that session's follow-up steps. A
  run left `running` by a crash is closed as `failed` after 4 hours and no longer blocks.
- **Read-only watchdog:** it never writes legislative data.

## On the site

- A record is "checked" at the later of its own `last_synced_at` and its session's last
  successful sync (incremental syncs touch only changed bills).
- After 6 hours without a check, bill pages, previews and summaries say so. Records from
  sessions that ended more than 30 days ago are final and never marked stale.
- The header chip shows our last successful check per session, and "(check delayed)" after
  6 hours without one.
- `/transparency#sync` shows the live per-session status: our last check and the
  Legislature's latest published change at that check. It separates the two causes of old-looking
  data: "our check is delayed" (our side), and "the Legislature has published no changes since
  then" (checked recently, no official change for 36+ hours; records are current).

## Testing the alert path

Run the watchdog workflow manually with `simulate_hours_since_success` set (for example `7`).
It pretends the last success was that many hours ago, starts a real catch-up sync and opens
an alert issue prefixed "[Simulated test]". The next scheduled run sees the real state and
closes the issue.

## Limitation

Every trigger above still runs on GitHub Actions. If GitHub Actions stops entirely, syncs
stop until it returns, and the site says "check delayed" rather than presenting old data as
current. An external scheduler (above) would add an independent trigger, but not an independent
runner.
