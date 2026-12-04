# Content inventory: credibility pass (December 2026)

Before-and-after record of user-facing copy changed in the credibility pass. Rules behind each change are in
[editorial-guidelines.md](editorial-guidelines.md). Copy not listed here was reviewed and kept.

## Structure

| Area | Before | After |
| --- | --- | --- |
| Navigation | Bills · Members · **Method** · About | Bills · Members · **Sources** · About |
| `/methodology` | Methodology page (sources, sync, status, summaries, Help Mode, figures, limits) | Permanent redirect to `/transparency`; `#fragment` links keep working |
| `/transparency` | — | Sources and transparency: independence, sources, coverage, updates, status, votes, figures, Help Mode, explanations and AI, accuracy, corrections, privacy, disclaimer |
| Footer | Independence statement, official source, source code | Adds Sources and transparency, Privacy, Report an error, About |
| Metadata | Title "Civic Texas", description only, default framework favicon | Descriptive default title, Open Graph and Twitter card, generated social image, brand-neutral folder icon, robots.txt, sitemap.xml; all from `config/brand.ts` |
| Bill page summary block | "No reviewed summary is available for this bill…" on every bill | Shown only when a reviewed summary exists (none do) |

## Copy

| Location | Before | After |
| --- | --- | --- |
| Home intro | "{name} copies official legislative records into one readable index…" | "Search bills in the Texas Legislature and follow them from filing to law: … whether it became law and when it takes effect." |
| Home section D | "What bills mean for you" — "Plain-language explanations … are not available yet. They will be published…" | "Learn to read a bill" — how amendments are marked, Help Mode, links to status rules and members |
| Home empty states | "No bills have been loaded yet." / "No actions have been recorded yet." / "None of the stored bills has become law yet." | "No recently filed bills are available." / "No recent official actions are available." / "No bills on this site have become law." |
| Home footer table | "Record coverage and freshness"; "Not yet synchronized"; "N bills · N actions · N documents. Copied from the … bulk files on a schedule; not live." | "Coverage and last check"; "Not yet checked"; "Checked against the … official files every three hours; not real time. How records are updated" |
| Coverage notice | "…a small sample of the 89th. Updated from official records every few hours…" | "Bills filed for the 90th Legislature (2027) and a selection of bills from the 89th Legislature (2025). Checked against official records every three hours, not in real time. What's included" |
| Outage notice | "Legislative data is unavailable right now. We couldn't reach our database…" (what still works only in Help Mode) | "Legislative records can't be loaded right now. This is a problem on our side; the official records are not affected…" with what still works and what to do, always visible |
| Stale notice | "It was last checked … longer than our 48-hour target. The official record may have newer actions." | Adds "Everything below is as of that check" and points to the official page under Sources |
| Error page | "…You can try again, or look up the bill…"; "Reference: {digest}" | "…other pages on this site may still work…"; "If you report this, include reference {digest}." |
| About, "Where things stand" | "This is an early proof of concept with a small sample of real bills… Accounts, notifications, AI summaries and community discussion are not available yet." | "What you can do here": list of working features, then coverage and "The site doesn't offer accounts, email alerts, comments or plain-language summaries of individual bills." |
| About, Independence | "Comments … when they are added, will represent…" | Removed (describes a feature that doesn't exist) |
| Bill status guide | "Not shown in this record yet:" / "We haven't stored the bill text yet" | "Not in this record:" / "The bill text isn't shown here" |
| Bill votes | "…isn't shown here for this bill yet. Senate member votes aren't included yet." | "…are not shown here… Senate member votes are not included. About voting records" |
| Bill text | "We haven't stored the text of this version yet" | "This version's text isn't shown here" |
| Committee votes | "…aren't loaded yet…" | "…are not included…" |
| Record vote without totals | "…we haven't matched it to a journal yet." | "…no House Journal total has been matched to it." |
| Bill index | "Not synchronized yet"; "No bills have been loaded yet"; "We hold the 90th Legislature and only a sample of the 89th." | "Not yet checked against the official source"; "No bills are available"; "This site holds bills from the 90th Legislature and a selection from the 89th." |
| Bill not found | "We hold the 90th Legislature and only a sample…" | Same sentence from `COVERAGE` |
| Members page | "That Legislature isn't loaded"; "No member records yet … haven't been loaded"; "Only the 89th is loaded so far. Earlier Legislatures will appear…"; "Not shown yet" | "No member records for that Legislature"; "No member records are available"; "Member records are available for the 89th Legislature only…"; "Not included on this page" |
| Help Mode sources | "Civic Texas methodology" → /methodology | "{name}, Sources and transparency" → /transparency |
| Help Mode entries | "Our database could not be reached"; "bulk files on a schedule. If a sync fails…"; "a small sample"; "Reports go to a review queue… we don't store your IP"; "aren't loaded yet" | Plain-language equivalents; coverage and frequency from `COVERAGE` |
| Report confirmation | "Your report was received and will be reviewed." | Unchanged; the transparency page states reports are stored privately for review with no published response time |

## Kept on purpose

- Every coverage, freshness, supplementary-source and missing-data disclosure (rewritten, not removed).
- "Not real time" wherever update timing is described.
- Joint-resolution, enacted-versus-effective and passed-versus-law explanations.
