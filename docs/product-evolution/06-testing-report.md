# 6. Testing report

Branch `feat/research-driven-evolution`, tested 2026-12-07 against production data, read-only, as the public (`anon`) role. No test writes to the database.

**Testing here is functional, visual and accessibility testing. It is not user research.** None of the design decisions has been validated with TexCivic's readers. [Traceability](05-traceability.md) lists the user tests each decision still needs.

## Automated

| Suite | Scope | Result |
| --- | --- | --- |
| TypeScript (`tsc --noEmit`) | whole web app | pass |
| ESLint | changed and new files | pass |
| Unit tests (`vitest`) | 140 tests, including 12 new ones in `src/lib/impact/briefing.test.ts` | pass |
| Production build (`next build`) | whole app | pass |
| Browser tests (Playwright, installed Chrome, against a production build) | 243 tests in 22 specs, including the new `e2e/briefing.spec.ts` | **233 passed, 10 skipped, 0 failed** |
| Skipped browser tests | the database-unavailable and disposable-database tests (`system-states`, `freshness`, `summaries`) | skipped by design: they need `E2E_UNAVAILABLE_URL` or a local write database, and none was started, to keep production read-only |
| Summarizer (Python) | the shared `taxonomy.json` still loads, with 36 groups; the new `lenses` key is ignored | pass, checked directly because pytest isn't installed locally |

### What the new tests cover

| Requirement from the brief | Test |
| --- | --- |
| First-time visitor | `briefing.spec.ts`, "first visit": the chooser is open, nothing is chosen, the empty briefing is explained, and uncovered topics say so |
| Returning visitor | "returning visitor": saved choices appear on the Overview; the briefing comes first with the chooser closed |
| Several circumstances, overlapping categories | "a briefing shows only complete…" (two circumstances, each bill listed once); unit test "lists each bill once when choices overlap" |
| No preferences | "first visit"; "unticking Remember keeps choices only on the page" |
| Insufficient classification | unit tests for each waiting reason (no summary, no classification, outdated, incomplete); "a profession the analysis doesn't cover gets an honest empty state" |
| Incomplete summaries | unit tests reject uncited, generic, unknown-group, "general" and "undetermined" impacts, and a missing overview, group or status |
| Amended legislation | unit test "holds back a summary of an earlier version when the text changes"; the index compares each summary's version with the bill's newest |
| Failed network | "failed network": the index request is aborted; an error notice and Try again appear, and the retry succeeds |
| Database unavailable | existing `system-states.spec.ts` (needs `E2E_UNAVAILABLE_URL`); the new pages use the same `DataUnavailableError` path: the Overview shows its notice, the index route returns 503 and the briefing shows its error |
| Mobile, desktop, ultrawide | briefing layout at 390, 1440, 2560 and 3440px: no horizontal overflow, no axe violations |
| Keyboard | choosing with Space; `keyboard.spec.ts` for the rest of the site |
| Accessibility | axe (WCAG 2.2 AA) at four widths; every checkbox has a name and a description; a correct heading order (h2 briefing, h3 group or profession, h4 implication, h5 bill) |
| Privacy | the address never changes; no request URL or body carries a choice; the index request has no query string |
| Accuracy | each briefing item is checked for a level label, "Why it matters", "Who could be affected", a citation and the official source, with none of "not yet determined", "not yet checked" or subject-only wording |
| Coverage is counted correctly | "awaiting impact analysis accounts for every bill": the table's rows add up to the record total |

## Visual review

Checked in the browser at 1440, 390, 2560 and 3440px, with and without choices.

Defects found and fixed:
- A group's "Show more" count was fixed at the first selection, so adding a choice hid bills. The count now follows the selection.
- Summaries were cut mid-sentence. They are now clipped at a sentence boundary.
- Each checkbox's accessible name included its whole description. The name is now the label, and the description is attached separately.
- Bill headings under implication groups repeated the group's heading level. They are now one level lower.
- At 1920px and wider, a briefing item left a wide gap between the summary and the status. The analysis now gets its own column.
- Subject names such as "Property Interests--Homestead" broke awkwardly at the double hyphen.
- Some summaries list the same group twice (two effects on one group), which caused duplicate React keys.
- The Overview's starting points offered topics that can't produce a briefing (utilities, the healthcare profession). They now offer covered topics only.

## Existing tests updated

The new Overview changed what three existing tests expect. The tests were updated; the behaviour they protect was kept.

- `homepage.spec.ts`, intro: the intro no longer holds a search form and an "Explore legislation" button. The test now checks the headline and lead, the two entry points, search one step down, and that Help Mode doesn't grow the intro.
- `help-mode.spec.ts`, persistence: it navigated through "Explore legislation"; it now uses the masthead's "Search bills" link.
- `homepage.spec.ts`, reading column: search now has its own module, "Find a specific bill". The test checks that the search box lines up with that module's heading, which at 1920px is in the second column.
- `wrapping.spec.ts`: the audit now also covers `/my-life`, `/my-profession` and `/awaiting-impact-analysis` at all four widths. It found single-word last lines in lens labels, waiting-reason labels and a hyphenated caption ("child-care workers."). These are fixed: labels bind their last two words, and captions keep the last two words in a no-wrap span (`KeepTogether`), because a no-break space doesn't stop a break after a hyphen.
- `wide-layout.spec.ts`, `bill-template.spec.ts`, `directory.spec.ts`: under four parallel workers, these measured pages before their streamed content arrived, while the page still showed "Retrieving records…". They now wait for the content before measuring. Each passed four repeated runs under load.

The accessibility scan at 1440px failed once under load with an aborted navigation, and passed on its own and in every later full run. It is recorded here as a timing flake, not a defect.

## Not covered

- **Usability with readers.** None has been done. A first-click test, a tree test of the five folders and a comprehension check of the waiting states are planned (see [traceability](05-traceability.md)).
- **Real assistive technology.** axe and keyboard tests are not a screen-reader session.
- **Database unavailable for the new pages.** This was checked by code path, not by running against an unreachable database.
- **Performance on slow networks.** The index is about 300 KB compressed and loads once per page. It hasn't been measured on a throttled connection.

## Front page edition (`feat/personalized-publication`, 2026-12-07)

Tested against a production build reading production data as the public (`anon`) role. No test writes to the database.

| Suite | Result |
| --- | --- |
| TypeScript, ESLint | pass |
| Unit tests (`vitest`) | 150 passed; `briefing.test.ts` rewritten for eligibility, matching, overlap, occupation inheritance, exclusions, the public edition, standing, dates and headlines |
| Browser tests (Playwright) | 238 tests: **228 passed, 10 skipped by design, 0 failed**; the new `e2e/edition.spec.ts` has 16 |
| Summarizer (`pytest`) | 30 passed, 8 skipped (need a local database) |

`edition.spec.ts` covers: first visit (public edition at once, chooser open, nothing chosen); choosing without a reload, form or change of address, with no request carrying a choice; overlapping choices listing each bill once; a nurse inheriting healthcare with the field note; **every one of the 38 choices** either showing cited stories or saying plainly that nothing is analyzed yet; possibly related bills kept apart; a returning visitor's chips and "since your last visit", stable across a reload; Reset and Remember; tampered stored values; network failure with Try again; keyboard choosing; status accuracy (no proposal presented as law, dates marked "if passed"); and layout and axe at 390, 1440, 2560 and 3440px.

Defects found in review and fixed: the chooser collapsed after the first choice; "renter" matched "people who rent vehicles"; long and structural headlines ("would add a new Chapter 83") led the page; joint resolutions' election dates read as effective dates; briefs stretched across 3440px; single-word last lines in meta lines and the awaiting table; and on a first visit at 1920px the first bill was below the fold, now answered by "Leading today" in the hero.
