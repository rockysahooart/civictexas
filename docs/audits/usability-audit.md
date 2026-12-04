# Usability audit

Dec. 2–3, 2026. Branch `phase3/usability-audit`. Findings are numbered in the [findings register](findings-register.md).
Companion audits: [accessibility](accessibility-audit.md), [design intent](design-intent-audit.md),
[responsive](responsive-audit.md).

## Method and limits

- **Heuristic evaluation** against Nielsen's ten heuristics, on every route at 390px and 1440px, Help Mode off and on.
- **Cognitive walkthrough** of 13 tasks by one evaluator (the auditor), asking at each step: will the reader know what
  to do, see the control, connect it to the goal, and understand the response?
- **Content audit** against [editorial-guidelines.md](../editorial-guidelines.md).
- **Edge cases**: unknown bill, unknown page, empty search, database unreachable, stale records, placeholder documents,
  versions published only as PDF, bills with 42 subjects and 23 record votes (89R HB 2), a 1,055-page bill (89R SB 1).

**Not done: testing with real users.** A walkthrough by the person who audited the code is not a usability test. See
"Human testing still required" at the end.

## Heuristic summary

| Heuristic | Assessment | Findings |
| --- | --- | --- |
| 1. Visibility of system status | Good. Freshness, coverage and outages are stated next to what they affect. Selection was invisible in forced colors; fixed. | F-04, F-13, F-24 |
| 2. Match with the real world | Good after fixes. Jargon ("RV#", "90R checked") and a placeholder shown as bill text were the main issues. | F-06, F-16, F-23, F-24, F-25 |
| 3. User control and freedom | Good. Back links, version tabs that keep position, Escape closes term definitions. Sticky readout hid focus; fixed. | F-03 |
| 4. Consistency and standards | Good. Page title and nav label disagreed on Members; party weights differed; fixed. | F-05, F-21, F-27 |
| 5. Error prevention | Report form validates before sending; summarizer now refuses non-text sources. | F-08, F-17 |
| 6. Recognition rather than recall | Good. Status vocabulary is constant; Help Mode explains in place. One open issue in seat charts. | F-07, F-19, F-29 |
| 7. Flexibility and efficiency | Section bar, search, filters. HB 2 was slow to load because every vote rendered up front; fixed. | F-09 |
| 8. Aesthetic and minimalist design | Strong. Caption buried, 42 chips and a one-item comparison chart removed. | F-10, F-11, F-12, F-26 |
| 9. Help users recover from errors | Outage page now has a reload action, a correct title and a reference to quote. | F-14 |
| 10. Help and documentation | Help Mode is thorough and sourced; notes on Members moved beside the figure; new entries for document states. | F-22 |

## Cognitive walkthrough

| # | Task | Result before | Result after |
| --- | --- | --- | --- |
| 1 | Find a bill by its number (HB 2) | Success | Success |
| 2 | Learn what a bill is about | Caption below the fold on mobile, under status | Caption directly under the identifier (F-11) |
| 3 | Tell whether a bill is law | Success; enacted text implied "in effect" | Points to the official effective date (F-25) |
| 4 | Reach the bill text on a phone | "Documents" hidden off the right of the section bar | Bar fades at the edge; reachable (F-13) |
| 5 | Read what a version adds or removes | Success: legend, inserted/deleted markup | Unchanged |
| 6 | Read a version only published as a PDF (HB 1365, HB 1344, SB 1) | Saw "This version is not currently available" as the text | Labeled PDF text, or the official PDF in place (F-06) |
| 7 | Find who authored and sponsored a bill | Success | Unchanged |
| 8 | See how a member voted on a record vote | Success with mouse; keyboard focus hidden under readout on mobile; "RV#" label | Focus kept clear; "House record vote 303" (F-03, F-23) |
| 9 | Find whether a bill has a fiscal note | Wording claimed none was "published" | States what the record lists (F-16) |
| 10 | See the party make-up of the House | Help notes far from the figure; title mismatch | Notes beside the figure; "Members of the Legislature" (F-21, F-22) |
| 11 | Learn an unfamiliar term with Help Mode | Success | Unchanged |
| 12 | Judge how current a record is | "90R checked" | "Checked against the official source {date}" (F-24) |
| 13 | Recover when records can't load | No reload action; stale page title | Reload button, title and reference (F-14) |

## Content audit

Development vocabulary was removed in the credibility pass (PR #14). This pass changed: "RV#" → "House record vote";
"90R checked" → "Checked against the official source"; fiscal note wording that claimed non-publication; the enacted
explanation; and added wording for every document state ([document-availability.md](../document-availability.md)).
Removed one claim that would have been false for 89R ("We check for web text every six hours"; 89R isn't in the
scheduled sync).

## Performance (lab)

Lighthouse 13.7, mobile emulation, local production build. **Lab numbers, not field data**: the local server queries
the remote production database over the internet, so server time and LCP are worse and noisier than on Vercel. No
field data (CrUX or Vercel Speed Insights) is available for this site.

| Page | Perf before → after | LCP after | CLS before → after | TBT after | A11y / BP / SEO |
| --- | --- | --- | --- | --- | --- |
| Home | 100 → 96 | 0.8 s | 0 → 0 | 210 ms | 100 / 100 / 100 |
| 89R HB 2 | 91 → 90 | 3.6 s | 0.075 → 0 | 60 ms | 100 / 100 / 100 |
| Members | 100 → 88 | 3.9 s | 0 → 0 | 40 ms | 100 / 100 / 100 |
| 90R HB 1344 (new PDF state) | — → 92 | 3.4 s | 0 | 20 ms | 100 / 100 / 100 |

Run-to-run variation on the remote database is several points; the Members LCP difference tracks database latency,
not page weight. The meaningful changes are the layout-shift fix (F-10) and HB 2's HTML falling from 4.4 MB to 1.1 MB
(F-09).

## Human testing still required

1. **Moderated usability sessions** with 5–8 Texans who don't follow the Legislature, on their own phones, covering
   walkthrough tasks 2, 3, 4, 6, 8 and 9. Success criterion: completes without help and can say whether the bill is law.
2. **Screen reader sessions** (see the accessibility audit): VoiceOver on iOS and macOS, NVDA and JAWS on Windows,
   TalkBack on Android.
3. **People with color-vision deficiencies** reading the seat charts (F-19).
4. **Comprehension check** of the PDF-text notice and the "published as a PDF" state (F-06): do readers understand
   which is official?
5. **Field performance**: enable a no-cost field metric (Vercel Speed Insights free tier, if the owner approves) or
   wait for CrUX data.
