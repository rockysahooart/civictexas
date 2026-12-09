# Heading weight audit (December 9, 2026)

Each heading on each public page, its role in the page's outline, and its weight before and after. The rule this applies is in [design-system.md, "Heading weights"](../design-system.md#type): primary section headings (every `h2`) 500, secondary headings 400, a heading under a secondary heading 500 again, bill headlines 400. Weights were read from the rendered text of each heading with Playwright: before from production (texascivic.org, main at `9205666`), after from this branch on `next start` against the same read-only database. Fonts, sizes, colours, layout, spacing, dividers and copy are unchanged. Weights do not vary by width, so the same table holds at 390, 1440 and 2560.

Screenshots are full page at 390, 1440 and 2560 in Chrome, reduced motion, JPEG at quality 60.

| Page | 390 | 1440 | 2560 |
| --- | --- | --- | --- |
| Front page | [before](screenshots/heading-weights/before/390_home.jpg) · [after](screenshots/heading-weights/after/390_home.jpg) | [before](screenshots/heading-weights/before/1440_home.jpg) · [after](screenshots/heading-weights/after/1440_home.jpg) | [before](screenshots/heading-weights/before/2560_home.jpg) · [after](screenshots/heading-weights/after/2560_home.jpg) |
| All bills | [before](screenshots/heading-weights/before/390_bills.jpg) · [after](screenshots/heading-weights/after/390_bills.jpg) | [before](screenshots/heading-weights/before/1440_bills.jpg) · [after](screenshots/heading-weights/after/1440_bills.jpg) | [before](screenshots/heading-weights/before/2560_bills.jpg) · [after](screenshots/heading-weights/after/2560_bills.jpg) |
| 89R HB 2 | [before](screenshots/heading-weights/before/390_bills_89R_HB2.jpg) · [after](screenshots/heading-weights/after/390_bills_89R_HB2.jpg) | [before](screenshots/heading-weights/before/1440_bills_89R_HB2.jpg) · [after](screenshots/heading-weights/after/1440_bills_89R_HB2.jpg) | [before](screenshots/heading-weights/before/2560_bills_89R_HB2.jpg) · [after](screenshots/heading-weights/after/2560_bills_89R_HB2.jpg) |
| 90R HB 1372 | [before](screenshots/heading-weights/before/390_bills_90R_HB1372.jpg) · [after](screenshots/heading-weights/after/390_bills_90R_HB1372.jpg) | [before](screenshots/heading-weights/before/1440_bills_90R_HB1372.jpg) · [after](screenshots/heading-weights/after/1440_bills_90R_HB1372.jpg) | [before](screenshots/heading-weights/before/2560_bills_90R_HB1372.jpg) · [after](screenshots/heading-weights/after/2560_bills_90R_HB1372.jpg) |
| The Legislature | [before](screenshots/heading-weights/before/390_legislature.jpg) · [after](screenshots/heading-weights/after/390_legislature.jpg) | [before](screenshots/heading-weights/before/1440_legislature.jpg) · [after](screenshots/heading-weights/after/1440_legislature.jpg) | [before](screenshots/heading-weights/before/2560_legislature.jpg) · [after](screenshots/heading-weights/after/2560_legislature.jpg) |
| Calendar | [before](screenshots/heading-weights/before/390_calendar.jpg) · [after](screenshots/heading-weights/after/390_calendar.jpg) | [before](screenshots/heading-weights/before/1440_calendar.jpg) · [after](screenshots/heading-weights/after/1440_calendar.jpg) | [before](screenshots/heading-weights/before/2560_calendar.jpg) · [after](screenshots/heading-weights/after/2560_calendar.jpg) |
| About | [before](screenshots/heading-weights/before/390_about.jpg) · [after](screenshots/heading-weights/after/390_about.jpg) | [before](screenshots/heading-weights/before/1440_about.jpg) · [after](screenshots/heading-weights/after/1440_about.jpg) | [before](screenshots/heading-weights/before/2560_about.jpg) · [after](screenshots/heading-weights/after/2560_about.jpg) |
| Sources and transparency | [before](screenshots/heading-weights/before/390_transparency.jpg) · [after](screenshots/heading-weights/after/390_transparency.jpg) | [before](screenshots/heading-weights/before/1440_transparency.jpg) · [after](screenshots/heading-weights/after/1440_transparency.jpg) | [before](screenshots/heading-weights/before/2560_transparency.jpg) · [after](screenshots/heading-weights/after/2560_transparency.jpg) |
| Bills not yet analyzed | [before](screenshots/heading-weights/before/390_awaiting-impact-analysis.jpg) · [after](screenshots/heading-weights/after/390_awaiting-impact-analysis.jpg) | [before](screenshots/heading-weights/before/1440_awaiting-impact-analysis.jpg) · [after](screenshots/heading-weights/after/1440_awaiting-impact-analysis.jpg) | [before](screenshots/heading-weights/before/2560_awaiting-impact-analysis.jpg) · [after](screenshots/heading-weights/after/2560_awaiting-impact-analysis.jpg) |
| Page not found | [before](screenshots/heading-weights/before/390_this-page-does-not-exist.jpg) · [after](screenshots/heading-weights/after/390_this-page-does-not-exist.jpg) | [before](screenshots/heading-weights/before/1440_this-page-does-not-exist.jpg) · [after](screenshots/heading-weights/after/1440_this-page-does-not-exist.jpg) | [before](screenshots/heading-weights/before/2560_this-page-does-not-exist.jpg) · [after](screenshots/heading-weights/after/2560_this-page-does-not-exist.jpg) |

## Front page (`/`)

| Heading | Level | Role | Before | After |
| --- | --- | --- | --- | --- |
| The typed headline | h1 | Page title | 700 | 700 |
| What applies to you? | h2 | Primary section | 500 | 500 |
| Home & family, Health & wellbeing, Money & everyday life, Work & business | h3 | Secondary: a category | 400 closed, 500 open | 400 |
| Bills on home & family (or "46 bills") | h4 | Under a category: heads its bills | 500 | 500 |
| "This bill would…" previews | h5 | Bill headline | 400 | 400 |
| What's happening in Texas | h2 | Primary section | 500 | 500 |
| Story headlines | h3 | Bill headline | 400 | 400 |
| By topic | h3 | Secondary | 500 | 400 |
| Home and property · 128 bills (and the other topics) | h4 | Under "By topic": heads its bills | 500 (count 400) | 500 (count 400) |
| Dates ahead, Find a bill | h2 | Primary section | 500 | 500 |
| New bills for you, What’s new since your last visit (returning reader with choices) | h2 | Primary section | 500 | 500 |
| Possibly related: N bills not yet analyzed (under "About these results") | h3 | Secondary | 500 | 400 |

With every category closed and choices made, the bills for everything chosen sit under an `h3` heading directly beneath "What applies to you?". It stays 500, because a heading over bill headlines is always medium; this is the one state where a heading shares its parent's weight.

## All bills (`/bills`)

| Heading | Level | Role | Before | After |
| --- | --- | --- | --- | --- |
| All bills | h1 | Page title | 700 | 700 |
| 1,895 bills (the count and its filters) | h2 | Primary section | 500 | 500 |
| HB 1401, 90R (each entry's bill number and session) | h3 | Secondary: an entry | 500 | 400 |
| HB 1372 (the preview's identifier) | h2 | Primary section: the preview | 500 | 500 |
| Summary (in the preview) | h3 | Secondary | 500 | 400 |

The same applies to the "Find bills by who they're relevant to" results (`impact-directory.tsx`): count `h2` 500, entry `h3` 400.

## A bill (`/bills/[session]/[billId]`; checked on 89R HB 2 and 90R HB 1372)

| Heading | Level | Role | Before | After |
| --- | --- | --- | --- | --- |
| The bill's headline or identifier | h1 | Page title | 700 | 700 |
| What it would do, Who it's relevant to, Where it stands, What you can do | h2 | Primary section | 500 | 500 |
| Main changes, When it would take effect (reviewed summary) | h3 | Secondary | 500 | 400 |
| Fields of work it names, What this means for you (or Your interests) | h3 | Secondary | 500 | 400 |
| What you can do now, If the bill moves forward | h3 | Secondary: a group of actions | 500 | 400 |
| Find who represents you, Contact the author, Testify at a committee hearing… | h4 | Under a group: one action | 500 | 500 |
| Official record | h2 | Primary section | 500 | 500 |
| History, Authors and sponsors, Committees and votes, Bill text and versions, Texas laws it changes, Subjects, Fiscal notes, Sources | h3 | Secondary: a record row | 500 | 400 |

The bill-not-found page has its title only (`h1`, 700).

## The Legislature (`/legislature`)

| Heading | Level | Role | Before | After |
| --- | --- | --- | --- | --- |
| The Legislature | h1 | Page title | 700 | 700 |
| House of Representatives, Senate, Composition over time | h2 | Primary section | 500 | 500 |

No change. Members are listed inside each chamber and in the seat figure's details panel, without headings of their own; there are no separate member pages. Figure titles and the "Not included on this page" notice are labels, not headings, and keep 500.

## Calendar (`/calendar`)

| Heading | Level | Role | Before | After |
| --- | --- | --- | --- | --- |
| Calendar | h1 | Page title | 700 | 700 |
| Next on the calendar | h2 | Primary section (a muted label) | 500 | 500 |
| The next event's title | h3 | Secondary | 500 | 400 |
| After that | h3 | Secondary (a muted label) | 500 | 400 |
| December 2026 (the month) | h2 | Primary section | 500 | 500 |
| Coming up | h2 | Primary section | 500 | 500 |
| December 2026, January 2027… (agenda months) | h3 | Secondary | 500 | 400 |
| How certain each date is, Where the dates come from | h2 | Primary section | 500 | 500 |
| An event's details (dialog title) | h2 | Primary section | 500 | 500 |
| Why it’s marked For you, Agenda, from the notice, N bills, How to take part, Sources (dialog parts) | h3 | Secondary | 500 | 400 |

The "Show" legend over the calendar's filters is not a heading and keeps 500.

## About, Sources and transparency, Bills not yet analyzed

| Page | Headings | Level | Role | Before | After |
| --- | --- | --- | --- | --- | --- |
| `/about` | About | h1 | Page title | 700 | 700 |
| `/about` | How it works, Independence, Credits | h2 | Primary section | 500 | 500 |
| `/transparency` | Sources and transparency | h1 | Page title | 700 | 700 |
| `/transparency` | On this page, and the 14 sections from Independence and neutrality to Legal disclaimer | h2 | Primary section | 500 | 500 |
| `/awaiting-impact-analysis` | Bills not yet analyzed | h1 | Page title | 700 | 700 |
| `/awaiting-impact-analysis` | Where things stand, What an analyzed bill has, By interest, Summarized, not yet on For you, No summary yet | h2 | Primary section | 500 | 500 |

No change: these pages have one level of sections.

## Page not found and error states

| Page | Heading | Level | Before | After |
| --- | --- | --- | --- | --- |
| 404 | Page not found | h1 | 700 | 700 |
| Error state (database unavailable) | The state's title, at 24px | h1 | 500 | 500 |

There are no public admin pages; the `components/admin` folder holds shared record components used by the pages above.
