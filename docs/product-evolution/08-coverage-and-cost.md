# 8. Coverage of personalized discovery, and the cost of expanding it

Measured 2026-12-07 against production as the public (`anon`) role, read only. No paid API call was made for this report.

## Audit of the 205 published summaries

All 205 approved summaries were checked for impact information that can be reused without new generation.

| Field | Summaries with it | Reusable as |
| --- | --- | --- |
| Written from the bill's newest version | 205 | requirement 6 |
| Plain-language overview (≥ 60 characters) | 205 | requirement 1 |
| `affected_groups` with a named group, an effect and a citation | 205 | requirement 3, "Who could be affected" |
| `exceptions_and_conditions` | 205 | "Exceptions and conditions" |
| `population_impacts` key present | 181 | — |
| `population_impacts` with at least one cited, classified impact | **177** | requirement 2, "Why it matters" and lens matching |
| Classified as "general" | 0 | — |

The 28 summaries without usable `population_impacts` were written before the impact taxonomy existed (24 have no key; 4 have an empty list). Their `affected_groups` are good, but placing them in a circumstance or profession from that free text would mean keyword matching, which the classification rules forbid. They wait for classification.

> Update, December 7: the front page ([9](09-front-page-edition.md)) also matches a choice to a group the reviewed summary names and cites, using patterns over those group names (never the bill text) and showing the group in quotation marks. These 28 bills can now appear through their named groups.

## Coverage today

| Bills | Count |
| --- | --- |
| In the record | 1,870 |
| **Qualify for personalized discovery** | **177** (9.5%) |
| Awaiting: no reviewed summary yet | 1,665 |
| Awaiting: summary without impact classification | 28 |
| Awaiting: text changed since its summary | 0 |
| Awaiting: analysis incomplete | 0 |

Each qualifying bill carries on average 2.4 classified impacts and 5.4 affected groups.

### By circumstance and profession

Seven of the 13 circumstances and five of the 10 professions can produce a briefing. The others have no group of their own in the 36-group taxonomy, so no bill can be placed in them without guessing; they say "Not yet covered by impact analysis".

| Covered | In briefings |
| --- | --- |
| Housing and property ownership | 50 |
| Healthcare and insurance | 25 |
| Education | 56 |
| Family and caregiving | 51 |
| Retirement | 24 |
| Disability and accessibility | 60 |
| Employment | 18 |
| Technology (profession) | 11 |
| Education (profession) | 23 |
| Government and public services | 18 |
| Small businesses | 17 |
| Independent professionals | 9 |

Not covered yet: cost of living; income and taxation; electricity and utilities; groceries and food assistance; transportation; individual rights; and the healthcare, finance and banking, retail and hospitality, manufacturing and logistics, and construction and real estate professions.

The live figures are on `/awaiting-impact-analysis` and change automatically as summaries are approved.

## Estimated cost of expanding coverage

Prices and token counts are those measured in [the operating cost audit](../audits/operating-cost-audit.md): $0.19 per published summary on Claude Opus 5.5 ($4 input, $20 output per million tokens), including regenerations. Message Batches are half price. Sonnet 5.5 costs half as much, but its quality on this task has not been evaluated. These are estimates; nothing has been run.

| Step | Bills | What it does | Estimate (standard) | With Batches |
| --- | --- | --- | --- | --- |
| A. Classify the 28 older summaries | 28 | Adds `population_impacts` from each summary and its bill text. Needs no new prompt. | about $2 (classification only) to $5 (full regeneration) | $1 to $3 |
| B. Add the missing groups to the taxonomy and reclassify | 205 | New groups for the 11 uncovered topics (for example taxpayers, utility customers, food-assistance recipients, drivers, voters, healthcare workers, financial institutions, retailers, manufacturers, builders). Needs a new prompt version and owner approval. | about $12 | about $6 |
| C. Summarize the bills without a summary | 1,665 | Full summaries in the current format, which also classify. About 86% of current-format summaries qualify (177 of 205). | about $316 | about $158 |
| A + B + C | 1,870 | Full coverage of today's record | about $330 | about $165 |

New bills keep arriving: each additional bill costs about $0.19 (or $0.10 with Batches) to bring into briefings. Text changes also remove a bill until its new version is summarized.

> Update, December 7: part of step C was run under a $100 cumulative authorization. See [the coverage run](09-front-page-edition.md#coverage-run-december-7-2026).

**None of these runs has been started.** The $40 authorization is used up. Each step needs your explicit approval and a budget.
