# 9. The front page as a personal edition

Branch `feat/personalized-publication`, stacked on `feat/research-driven-evolution`. Built and tested 2026-12-07 against production data, read only, as the public (`anon`) role. Not merged or deployed.

This replaces the five Figma explorations of the front page. Those were a request for alternative directions; the next brief asked for a working implementation instead, so the explorations were not carried further.

## What the front page is now

The front page is a publication about what the Texas Legislature could change, and for whom. It is not a dashboard. A first-time visitor sees, without scrolling at 1440px and wider:

1. A dateline (Texas time), the headline "What the Texas Legislature could change, and who it could affect", and a lede saying proposals are marked as proposals.
2. **Leading today**: the three leading stories' headlines, linked to the bills.
3. **Tell TexCivic about your life and work**: the chooser, open, with nothing chosen.

Then, in this order:

| Section | Id | What it holds |
| --- | --- | --- |
| Your edition | `#your-edition` | A sentence that names what was chosen ("For someone who rents and is raising children"), the chooser or the chosen items as removable chips, Reset, and Remember |
| What could affect your life | `#your-life` | Bills matched to the life choices, a lead story and a column of briefs |
| What could affect your profession | `#your-work` | The same, for the field and occupation |
| What's changing in Texas | `#texas` | The public edition, the same for everyone: a lead story, briefs, and counts "By part of life" |
| New proposals relevant to you | `#new-proposals` | Matched bills filed in the last 14 days |
| Developments since your last visit | `#since-last-visit` | Matched bills with an official action after the previous visit, newest first, for a returning visitor who chose to be remembered |
| Laws taking effect soon | `#taking-effect` | Enacted bills whose official history has an effective date still ahead; otherwise a plain statement that none has one, and the next session and dated proposals marked "if passed" |
| Find a specific bill | `#find` | Search, the register, the Legislature and the last sync time |

The personal sections appear only once something is chosen. The public edition is server-rendered and stays when the personal data can't load.

### Story hierarchy

Every story is in the same order: what could change (a plain-language headline from the reviewed overview, set in Inter), who could be affected, why it matters to you, the status, and then the identifiers and evidence (bill number, session, the official caption in the serif, and the official record). The serif is kept for the Legislature's own words.

Status lines say "Proposed — not law", "Law" or "Stopped" from the official status. Dates come only from the official record. A proposal's date reads "Would take effect September 1, 2027, if passed", and a joint resolution's reads "Would go to voters November 2, 2027, if the Legislature passes it".

### Choices

There are 27 life choices in nine groups (home, work, school, family and caregiving, health care, retirement, money and everyday costs, getting around, also). Work choices are 11 fields; four of them offer occupations (nurse, physician, pharmacist, therapist, EMS; teacher, faculty, school leader; police, firefighter, state employee; insurance agent). Choosing an occupation replaces its field: the occupation already includes the field's bills, and the page says when a bill names the field rather than the occupation.

Each choice shows its count of analyzed bills, or "No analyzed bills yet".

## How a bill is matched to a choice

Only bills with a complete, cited, reviewed analysis appear: an overview, at least one named group with a cited effect, an official status, and a summary of the current text. Each choice matches a bill in one of two ways:

- **Classified impact**: the summary's `population_impacts` places the bill in one of the choice's populations (direct, conditional or indirect, with a citation).
- **A group the bill names**: one of the summary's cited `affected_groups` matches the choice's patterns, less its exclusions. The page shows the group in quotation marks ("The bill names “licensed vocational nurses”:") with the effect and its citation, so the reader can see why it is there.

The second path is pattern matching over reviewed, cited group names, not over bill text or captions. It never says a bill affects a group the analysis didn't name. Exclusions keep near-misses out (for example "people who rent vehicles" from renters, "teachers' retirement system trustees" from retirees). The patterns are in `web/src/lib/impact/preferences.json` and tested in `briefing.test.ts`.

Bills are ranked by how directly they match (direct, then a stated named group, conditional, indirect, an inferred named group) and by how recently they moved.

Bills the Legislature filed under a related subject but without an analysis are listed apart, under "Possibly related bills, not yet analyzed", with the statement that no reviewed analysis says who they affect or how.

## Privacy

Choices stay in the browser: `localStorage` when Remember is on, otherwise memory for the open tab. They are never in the address, a cookie, a request, analytics or a server log. The page loads one parameter-free file (`/api/edition`, cached 15 minutes) and does all matching locally. A returning visitor's previous visit day is stored with the choices, and only when Remember is on. Reset clears everything. Old briefing preferences (`texcivic.briefing.v1`) carry over once and are deleted.

`/my-life` and `/my-profession` redirect to `/#your-edition`.

## Coverage run, December 7, 2026

Authorized by the owner: up to $100 cumulative recorded model spending, from existing Anthropic credits, with no credit purchased. Run in controlled batches on `claude-opus-5-5`, four parallel workers, each call refused in advance if the recorded total plus that call's worst case could pass the batch's limit.

| Batch | Bills attempted | Passed validation | Rejected | Spend | Recorded total after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Before the run | | | | | $39.27 |
| 1: zero-coverage choices first | 112 | 108 | 4 | $15.42 | $54.69 |
| 2: choices still under 10 | 132 of 160 | 123 | 9 | $19.37 | $74.05 |
| 3: caregivers, retirees, veterans, pregnancy, licensed trades, taxpayers, mental health, energy, drivers | 119 of 138 | 112 | 7 | $18.55 | **$92.60** |
| **Total** | **363** | **343** | **20** | **$53.34** | |

- Batch 2 stopped when all four workers lost the connection at once (a 10-minute read timeout). Those four calls were not recorded. Each could have cost at most $0.89 at the ceiling price, so up to $3.56 may be unrecorded. Batch 3 was therefore limited to $93, and the run ended there, with **$7.40** of the authorization unused and held back as that margin. The 28 batch 2 bills and 19 batch 3 bills not reached were all for choices already above 20 (retail, consumers, finance, drivers).
- The remaining Anthropic credit balance could not be verified: it is shown only in the Anthropic Console, which this session can't sign in to.
- 205 published summaries were reused without any new call. 343 summaries are new.
- 1,322 of the 1,870 bills in the record still have no summary.

Rejected, and not shown: misattributed quotes (HB 113, HB 1089, HB 1299, SB 49, three of them rejected again after earlier runs), a quote not in the text (HB 473), a SECTION the bill doesn't have (HB 547, SB 34, SB 42), income classified without a quoted income test (HJR 36, SB 225), a proposal described as law (HB 1009, SB 92, SB 227), identity groups the text doesn't name (HB 286, HB 1219), and output cut off at the token limit (HB 180, HB 362).

### Coverage by choice

"Published before" counts the 205 summaries published before the run. "Published after" adds the 343 new summaries, approved by the owner on December 7. Both columns use today's matching rules. An occupation's count includes the bills that name its field.

| Group | Choice | Published before | Published after | Range |
| --- | --- | ---: | ---: | --- |
| Home | I rent | 5 | 32 | 21–50 |
| Home | I own a home | 45 | 90 | over 50 |
| Home | Without stable housing | 3 | 13 | 10–20 |
| Work | I work for an employer | 19 | 38 | 21–50 |
| Work | I'm looking for work | 4 | 22 | 21–50 |
| School | A K–12 student in the family | 38 | 53 | over 50 |
| School | In college or paying for it | 31 | 48 | 21–50 |
| Family and caregiving | Raising children | 48 | 99 | over 50 |
| Family and caregiving | Expecting or a new parent | 8 | 34 | 21–50 |
| Family and caregiving | Caring for an older or disabled relative | 3 | 4 | 3–9 |
| Health care | Medicaid or CHIP | 6 | 36 | 21–50 |
| Health care | Medicare | 2 | 2 | below 3 |
| Health care | Health insurance through work or a plan | 4 | 33 | 21–50 |
| Health care | No health insurance | 0 | 4 | 3–9 |
| Health care | Living with a disability | 62 | 79 | over 50 |
| Health care | Mental health or substance use care | 12 | 46 | 21–50 |
| Retirement | Retired or in a pension system | 11 | 16 | 10–20 |
| Retirement | 65 or older | 17 | 20 | 10–20 |
| Money and everyday costs | A limited income | 7 | 29 | 21–50 |
| Money and everyday costs | Utility bills | 3 | 27 | 21–50 |
| Money and everyday costs | Prices and consumer protection | 6 | 57 | over 50 |
| Money and everyday costs | Taxes | 2 | 33 | 21–50 |
| Getting around | Driving or commuting | 5 | 47 | 21–50 |
| Also | A veteran or military family | 15 | 31 | 21–50 |
| Also | Living in a rural area | 3 | 12 | 10–20 |
| Also | Living in the border region | 0 | 15 | 10–20 |
| Also | Living on the Gulf Coast | 0 | 4 | 3–9 |
| Work | Health care | 25 | 90 | over 50 |
| Work | — Nurse | 18 | 74 | over 50 |
| Work | — Physician or physician assistant | 20 | 81 | over 50 |
| Work | — Pharmacist | 18 | 76 | over 50 |
| Work | — Therapist, counselor or social worker | 21 | 79 | over 50 |
| Work | — EMS or paramedic | 19 | 77 | over 50 |
| Work | Education | 31 | 41 | 21–50 |
| Work | — Teacher | 28 | 37 | 21–50 |
| Work | — College faculty or staff | 27 | 37 | 21–50 |
| Work | — Principal or school administrator | 26 | 35 | 21–50 |
| Work | Government and public safety | 28 | 102 | over 50 |
| Work | — Police or peace officer | 28 | 99 | over 50 |
| Work | — Firefighter | 23 | 92 | over 50 |
| Work | — State employee | 22 | 88 | over 50 |
| Work | Technology | 16 | 29 | 21–50 |
| Work | Finance and insurance | 8 | 51 | over 50 |
| Work | — Insurance agent or adjuster | 8 | 51 | over 50 |
| Work | Retail and hospitality | 6 | 38 | 21–50 |
| Work | Construction and real estate | 22 | 67 | over 50 |
| Work | Energy, manufacturing and logistics | 5 | 56 | over 50 |
| Work | Business ownership | 24 | 96 | over 50 |
| Work | Licensed professions and trades | 12 | 38 | 21–50 |
| Work | Farming and ranching | 2 | 27 | 21–50 |

**Every choice has at least three bills except Medicare.** Four choices stay under 10 because the record doesn't have more that a reviewed analysis could honestly place there, not because of budget:

- **Medicare** (2): Medicare is federal. No unsummarized 90R bill concerns it.
- **No health insurance** (4), **Living on the Gulf Coast** (4): every candidate bill found by official subject and caption was summarized. Most don't name these groups.
- **Caring for an older or disabled relative** (4): the bills filed under disability and aging subjects name the people served, not family caregivers. Review also removed three false matches: agency staff and foster or adoptive families, who aren't "caring for a relative".

Bills weren't added to a choice to reach a number. A bill counts only when its own reviewed analysis classifies an impact on the group or names the group with a cited effect.

## Automated validation is not human review

Every new summary passed automated validation: every quote is found in the official text and in the SECTION it is attributed to, each classification has the evidence its rules require (for example a quoted income test before "low-income"), and nothing is presented as law that isn't. Summaries that failed were rejected and are not shown.

Automated validation is not a human reading. The new summaries were saved as `pending_review`, and none appeared on the site until the owner approved them. No summary was approved by the system or by Claude. On December 7 the owner approved all 343 in chat, as a bulk approval. Each one's `review_notes` records that approval and that the summaries were not read one by one against the official text before approval.
