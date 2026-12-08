# Calendar: coverage audit and sources

Audit date: December 7, 2026. The 90th Legislature convenes January 12, 2027.

## Why the calendar was sparse

The Calendar page showed a handful of dates a month, and none for most of 2026. Each cause was checked
against the official sources.

| Cause | Finding |
| --- | --- |
| Incomplete ingestion | **The main cause.** The calendar read only what bill histories record: "Scheduled for public hearing" actions, session dates and "Effective on" actions. Committee notices were never read, so meetings without bills (every interim hearing) were missing. Texas Legislature Online listed 199 House, Senate and joint meeting notices for the 89th Legislature since June 2025 (155 scheduled, 30 revised, 14 cancelled), none on the calendar. The Sunset Commission's meetings (December 2, 3, 15 and 16, 2026, and its comment deadline) were not read at all. Effective dates came only from bills synced here: 15 of the 1,326 laws enacted in 2025 (the regular session and the second called session). |
| Database limitations | No table held events that are not bill actions. Interim hearings, Sunset meetings and laws not synced here had nowhere to go. |
| Filtering logic | The month view opened on the month of the next event, not the current month, and had no "next event" or agenda, so an empty month looked like a broken page. Nothing was filtered out wrongly. |
| Actual legislative inactivity | **Real, now.** No committee meetings are posted for December 2026 or January 2027 as of this audit; Texas Legislature Online's upcoming-meetings pages for the House, Senate and joint committees are empty. The interim is quiet, and the calendar says so instead of inventing dates. |

## What the calendar now reads

| Dates | Source | Certainty shown |
| --- | --- | --- |
| Committee meetings, hearings and formal meetings, House, Senate and joint, interim and session | Each committee's meeting notice on Texas Legislature Online (`capitol.texas.gov/tlodocs/{session}/schedules/html/…`), found from the upcoming-meetings pages and each committee's meetings list | Confirmed (official notice). "Revised", "Rescheduled" and "Cancelled" as the notice says |
| Meetings known only from bill histories ("Scheduled for public hearing") | Bill history XML on the Legislative Council's FTP server | Confirmed, replaced by the notice when one exists |
| Sunset Advisory Commission meetings and the public-comment deadline | `sunset.texas.gov/sunset-commission-meetings` | Confirmed for the next meeting; tentative and conditional ("only if there is unfinished business") as the Commission says |
| Days laws take effect | The Council's reports of bills signed by the governor and filed without signature (`ftp.legis.state.tx.us/bills/{session}/reports/signedbygov.htm`, `filedwogovsign.htm`), and for "See remarks" the bill's history | Law |
| Session start, end, bill-filing deadline, veto deadline | Session records and the Texas Constitution, art. III §§ 5 and 24, art. IV § 14; Government Code § 301 | Law, or expected until a session records its end |
| House and Senate rules deadlines (committee reports, second reading, conference reports) | Counted from the session's start using the 89th Legislature's rules calendar (Legislative Reference Library) | Tentative: the House and Senate adopt their rules after the session convenes |
| When a proposal would take effect | The bill's text, from approved summaries | Conditional: only if it passes |

Nothing is added to fill an empty month. A law with no effective date on the record (165 of 1,326 in 2025, mostly
"See remarks" with no date in the history) is left off rather than guessed.

## Data model

One table, `calendar_events` (migration `20261207000001_calendar_events.sql`), holds posted notices, Sunset events
and days laws take effect. Each row keeps its official `source_url`, status, agenda, participation instructions and
documents as published, and a content hash so an unchanged notice is not rewritten. The public and web roles read
it; only the ingestion role writes. Session dates, bill-history hearings and proposals stay where they were and are
combined on the page.

## How it runs

`python -m civictexas_ingest calendar` runs after each scheduled sync (`.github/workflows/sync.yml`), as its own
step: a failure there never affects legislative records. Each source is a separate `sync_runs` row (mode
`calendar`), which the Calendar page reads to say when each source was last checked; the watchdog and the
site's freshness notice read only the `tlc_ftp` rows and are unaffected.

- Notices: the upcoming-meetings pages for the House, Senate and joint committees, then each notice listed. A
  past meeting already stored is not fetched again unless its listing changed (for example, newly cancelled).
- Sunset: one page.
- Laws: two reports per session, at most once every 20 hours (`--law-hours`); about 30 bill histories for
  "See remarks", only once each.

A run with nothing new makes 4 requests (measured December 7, 2026); the first full run made 323. All requests are to free public government sites, one per
second. No paid service or AI model is used.

To backfill interim meetings for a past legislature (done once, December 2026):

```bash
python -m civictexas_ingest calendar --sources notices --history 89 --since 2025-06-03
```

`--history` reads every committee's meetings list for that legislature, which is about 150 extra requests.

## On the page

- **Next on the calendar**: the next date that is not cancelled, even when this month is empty, and the three after it.
- **Month** and **agenda** side by side on wide screens; the agenda lists every upcoming date in order, or earlier
  ones.
- **Event types** each have a restrained tint and a short text label, used the same in the month and agenda, and
  a legend that filters them. Colour is never the only signal: every event names its type, status and certainty
  in words, and tentative, conditional and cancelled events also differ by border (dashed, dotted, struck
  through).
- **For you**: dates whose bills the front page matched to the reader's choices, or whose notice text names one
  of them, carry a "For you" label; "Only what's relevant to you" filters to those and to dates that apply to
  everyone (session and deadlines).
- **Details** open in a dialog: time, place, chair, agenda as published, bills (linked here when synced,
  otherwise to Texas Legislature Online), how to take part (comments, witness registration, broadcast) and the
  official sources.

### Event colours

Tints sit on paper (#faf9f6). Text on each tint is at least 7.8:1 (WCAG AAA); each edge colour is at least 3.35:1
against paper. The hues are teal, rust, ochre, olive, slate and plum; none is the cobalt kept for the interface or a
party colour. Simulated with the Machado (2009) model, the edges stay apart under protanopia, deuteranopia and
tritanopia (smallest difference ΔE 4.9, Committee and Sessions under protanopia), but some light tints converge
(Sunset and Laws under deuteranopia), so colour only helps scanning: every event also names its type in words.

| Type | Tint | Text | Edge |
| --- | --- | --- | --- |
| Committee meetings | #dcecec | #17494a | #3f8789 |
| Sunset Commission | #f5e3d6 | #6e3315 | #b8693a |
| Deadlines | #f3e9cc | #584008 | #a98323 |
| Laws take effect | #e3ebd6 | #334b1c | #738f4a |
| Sessions | #e8eaee | #333b47 | #7d8796 |
| Elections | #ebe2ee | #523559 | #94709c |
