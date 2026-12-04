# System states

Every page says what happened, what still works and what to do next. No state blames the visitor, and no state hides the official source. Tests are in `web/e2e/`.

| State | Where | What the visitor sees | Test |
| --- | --- | --- | --- |
| Loading | `/bills` | "Retrieving records…" placeholders shaped like the results | — |
| Empty results | `/bills` | "No bills match this search", the bill number if one was typed, a link to search again without filters, coverage note | `directory.spec.ts` |
| Invalid search parameters | `/bills` | Results for the usable criteria and a warning naming the ignored parameters | `directory.spec.ts` |
| Page out of range | `/bills?page=999` | "There is no page N for this search" and a link to page 1 | `directory.spec.ts` |
| Missing bill | `/bills/[session]/[id]` | "Bill not in our index", coverage help and a link to Texas Legislature Online | `dossier.spec.ts` |
| Text read from the PDF | Bill page, Documents | "Read from the PDF" notice above the text; link to the official PDF; Help Mode `document.pdf-text` | `dossier.spec.ts` |
| Published only as a PDF | Bill page, Documents | Notice, "Open the official PDF" button (44px), embedded PDF from 640px up; Help Mode `document.pdf-only` | `dossier.spec.ts` |
| No text and no PDF link | Bill page, Documents | Notice linking to the official bill page; Help Mode `system.missing-text` | — |
| No fiscal note listed | Bill page, Fiscal notes | "The official record lists no fiscal note for this measure" | — |
| Fiscal note listed without a link | Bill page, Fiscal notes | "Listed in the official record, with no document link published" | — |
| Partial coverage | Home, `/bills` | Always-visible coverage notice (90th Legislature loaded, 89th sampled) | `responsive.spec.ts` (renders) |
| Stale data | Bill page, home | "This record may be out of date" with the last check time | — |
| Database unavailable | All data pages | "Legislative data is unavailable right now", a link to the official source, HTTP status below 500 | `system-states.spec.ts` |
| Offline | All pages | "You appear to be offline" banner, which clears on reconnect | `system-states.spec.ts` |
| Server error | All pages | Focused heading, "Try again", link to the bill index and an error reference | — |
| Report: invalid | Bill page | What to fix; the typed text is kept | `dossier.spec.ts` |
| Report: rate limited | Bill page | "Too many reports…"; the typed text is kept | `system-states.spec.ts` |
| Report: network failure | Bill page | "Nothing was sent…"; the typed text is kept | `system-states.spec.ts` |
| Report: success | Bill page | "Your report was received" status message | `system-states.spec.ts` |

## Legislative figures

| Situation | What the figure does | Test |
| --- | --- | --- |
| Member list adds up to the journal totals | Seat diagram, party breakdown and full member list | `figures.spec.ts` |
| Member list doesn't add up | Totals only, a warning, and the list as printed; no seat diagram | `legislature.test.ts` (categories) |
| Totals but no member list (Senate, committees) | Totals bar only | — |
| Record vote with no totals | Says the history lists it without totals | — |
| Name not linked to a member | Seat drawn with "party not matched" and "district not matched" | `legislature.test.ts` |
| Fewer member records than seats | Extra seats drawn as "no member record", with a caption saying this doesn't mean vacant | `figures.spec.ts` |
| More member records than seats (mid-session changes) | All records drawn; caption explains | — |
| Joint resolution or amendment vote | Threshold explained in words, no line | `legislature.test.ts` |
| Procedural, concurrence or conference vote | No threshold | `legislature.test.ts` |
| Legislature not loaded (`/legislature?legislature=…`) | Warning, then the latest loaded Legislature | — |
| No member records at all | "No member records yet" | — |
| Member data stale | "(may be out of date)" next to the check time | — |
| Database unavailable | The standard outage notice | `system-states.spec.ts` (other pages) |
| District maps, committee membership | Listed under "Not shown yet" | — |

## Running the state tests

Outage tests need a second app started with an unreachable database. Report tests need a third app on a local, disposable database. They never send reports to production.

```bash
cd web && DATABASE_URL=postgresql://nobody@127.0.0.1:1/none npx next start -p 3401
```

```bash
cd web && DATABASE_URL=postgresql://postgres@localhost:54329/civictexas npx next start -p 3402
```

```bash
cd web && E2E_UNAVAILABLE_URL=http://localhost:3401 E2E_WRITE_URL=http://localhost:3402 npx playwright test
```

## Known gaps

- A missing bill page returns HTTP 200 with the not-found content (a soft 404). Next.js streams the page before the bill lookup finishes.
- Loading, server-error, stale and missing-text states are not covered by automated tests.
- Stale-data notices depend on the sync's last successful run. There is no alerting yet.
