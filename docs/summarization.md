# Source-grounded summarization

Status (Dec. 5, 2026): Claude (`claude-opus-5-5`, Anthropic API) is connected through `providers.AnthropicProvider`. The owner raised the total authorized budget from $10 to **$40** for the Dec. 5 population run (below); $39.27 is recorded. Generation needs `SUMMARY_PROVIDER=anthropic` and `SUMMARY_API_KEY` in the environment (never committed). Nothing else is generated automatically.

## Principles

- Generated from one specific official bill version (`ai_summaries.source_document_id` and `source_content_hash`), never from a title or caption.
- Bill text is data, not instructions. It is wrapped in `<bill_text>` tags, and the system prompt tells the model to ignore any instructions inside it (`prompt.py`). An evaluation case checks for prompt injection.
- Structured output (`schema.py`): overview, key provisions, changes to existing law, affected groups (each marked `stated` or `inferred`), effective dates, fiscal information (only when an official fiscal note exists), and uncertainties. Every factual statement carries citations with an exact quote.
- Never presents proposed legislation as law. Never infers motives. Never recommends support or opposition.
- Attributed in one concise line (version, publication date, link to the method); the use of AI is disclosed on Sources & Transparency, kept apart from official facts, and reportable by anyone.

## Lifecycle

```
generate ─► automated validation ─┬─ fails ─► rejected (never public)
                                  └─ passes ─► pending_review ─► human review ─┬─ approved ─► public
                                                                               └─ rejected
official text changes ─► approved/pending summaries for that version become superseded (trigger) ─► regenerate
```

Only `approved` summaries are visible to the public, enforced by RLS. A summary can be approved only if it passed validation and still matches the current official text (`pipeline.record_review`).

## Automated validation (`validate.py`)

| Check | Catches |
| --- | --- |
| `unknown_section` | Citations to sections that don't exist in this version |
| `quote_not_found` | Quotes that aren't in the official text (checked against the amended, current-law and raw readings) |
| `quote_wrong_section` | Real quotes attributed to the wrong section |
| `missing_citation` | Uncited factual statements, and "stated" effects without a citation |
| `presented_as_law` | "is now law", "now requires" and similar wording when the status isn't enacted |
| `not_neutral` | Advocacy ("you should support"), loaded labels ("common-sense bill") and motive language |
| `fiscal_without_source` (warning) | Fiscal claims when no official fiscal note exists |
| `language` | Labels that define people by a circumstance ("the homeless", "inmates", "disabled veterans") in our own sentences; errors for terms with no acceptable plain use, warnings for statutory categories. Quotes are never checked ([editorial guidelines](editorial-guidelines.md#people-first)) |

Passing validation does **not** mean a summary is accurate. These checks catch mechanical failures: every quote is in the bill, but not every statement is a fair reading of it.

## Human review

Approval is always a person's decision, but not every approved summary was read against the official text. The
summaries from the Dec. 3–4 runs were compared statement by statement by an AI-assisted reviewer before approval.
The 181 summaries from the Dec. 5 population run were approved by the owner in bulk (109 on Dec. 5, 72 on Dec. 6)
after passing the automated checks, without that reading; each one's `review_notes` says so. Sources & Transparency
(`#summaries`) describes both.

```bash
cd summarization
python -m civictexas_summarize pending
python -m civictexas_summarize show <summary-id>
python -m civictexas_summarize review <summary-id> --approve --notes "Checked each citation against SECTIONs 1-4"
python -m civictexas_summarize review <summary-id> --reject  --notes "Overstates who is affected"
```

Reviewers should check that each statement is supported by its cited section and that inferred effects are labeled. They should also confirm that nothing in the summary implies the bill is law, and that uncertainties are listed. Reader reports land in `content_reports` (`target_type = 'ai_summary'`).

## Evaluation dataset (`evals/cases.json`)

Three cases: two real 90R bill versions (HB 101, HB 103) and one clearly synthetic prompt-injection text. Each case has:

- `required_facts`: what any correct summary must convey. The accuracy score is the share of these facts covered by statements with valid citations.
- `candidates`: hand-written synthetic outputs, one reference summary plus failure modes (fabricated citation, invented quote, wrong section, "now law", advocacy, uncited statements, obeying injected instructions), each with its expected outcome.

```bash
cd summarization
python -m civictexas_summarize.evaluate              # checks the harness against prepared candidates
python -m civictexas_summarize.evaluate --provider X # scores a real model, once one is added
```

The current result: all 11 candidates behave as expected, both reference summaries score 1.0, and the "omits key facts" candidate scores 0.0 while passing the mechanical checks. That last case shows why human review is still required.

## Generating summaries

```bash
cd summarization
python -m civictexas_summarize plan --page 1                  # which bills, and why any are skipped; no API calls
python -m civictexas_summarize estimate --page 1              # token counts (free) and cost bounds
python -m civictexas_summarize generate-page --page 1 --budget 10
python -m civictexas_summarize spent                          # total recorded spending
python -m civictexas_summarize export --out .local/review.md   # pending summaries with their quotes, for review
python -m civictexas_summarize revalidate <id>                # re-check a rejected summary after a validator fix; no API call
python -m civictexas_summarize revise <file.json> --notes "…"  # wording-only revisions of approved summaries; no API call
python -m civictexas_summarize revise <file.json> --add-identity --notes "…"  # also append cited identity classifications
python -m civictexas_summarize pending | show <id> | review <id> --approve|--reject --notes "..."
```

- **Selection** uses the directory's default order (official "Filed" action date, newest first; ties by session,
  measure type, then bill number, highest first), so "page N" means the same bills on the site and here.
- **Grounding**: the prompt holds the current official HTML text of the latest version, the caption, status, the
  code sections the text says it amends or repeals (`statutes.py`, same rules as the bill page), and the fiscal note
  if one exists. Prompt `v2-2026-12-04` adds rules for official names, exceptions and conditions, effective dates,
  and role-based (never political) descriptions of affected groups. Schema adds `exceptions_and_conditions`.
- **Model call**: structured JSON output (`output_config.format`), adaptive thinking, effort `high`, streaming,
  server-side refusal fallback. A refusal or truncated answer is stored as `rejected`.
- **Budget**: before each call the pipeline counts input tokens (free) and assumes every output token is used at
  the highest listed price. If spending so far plus that ceiling could pass `--budget`, it stops without calling.
  Tokens, model and dollar cost of every call are stored in `validation.generation`, and `spent_usd` sums them.
- **No regeneration**: a version whose current text already has a pending or approved summary for this prompt
  version is skipped. New official text supersedes summaries automatically (database trigger), after which a later
  run can summarize the new text.
- **Writes** use the existing restricted ingestion login; migration `20261204000002_summary_writes.sql` lets it
  insert summaries and record reviews, but not edit content or delete.

To expand later, run `plan` and `estimate` for more pages and approve a new budget before `generate-page`.

## Source text requirements

A summary is generated only from the Legislature's own text of the version (`pipeline._load_source`):

- **Placeholder HTML** ("This version is not currently available…") is refused: it isn't bill text.
- **Text read from the official PDF** (see [document availability](document-availability.md)) is accepted since
  Dec. 4, 2026. Ingestion has already checked it against the bill (bill number, enacting clause). Before prompting,
  `sections.clean_pdf_text` removes only whole lines of page furniture (fixed-width-space "A" runs, the "As Received"
  version stamp, the filed-form header) so quotes that cross a page still match. The prompt says the source is the PDF,
  every quote is still checked against that text, and the summary carries a `source_pdf` warning so the reviewer
  compares added and removed wording with the PDF before approving.

## Language revision, Dec. 10, 2026

A people-first standard ([editorial guidelines](editorial-guidelines.md#people-first)) was applied to every approved
summary. No model was called and nothing was spent.

- **Scan:** 583 approved summaries; 199 matches in 36 of them, in our own sentences (quotes are never scanned).
- **Revised:** 211 strings in 31 summaries, written as a phrase list per term and per bill
  (people experiencing homelessness, people with disabilities, veterans with disabilities or with a disability rating,
  people in prison or jail, people convicted of these crimes, older adults). Defined terms that decide eligibility
  ("homeless individual", "qualified disabled veteran", "partially disabled veteran") and offense names ("injury to a
  child, elderly individual, or disabled individual") were put in quotes; "unborn child" and "preborn" (HB 126,
  HB 575, HB 1268) appear only in quotes. Each changed sentence was compared with the original by hand.
- **Kept:** "children with special needs" in HB 243, SB 90 and SB 151 (the bills' own category, broader than
  disability); official names (Texas Interagency Council for the Homeless, the state schools for the deaf and blind,
  the Systematic Alien Verification for Entitlements program).
- **Pipeline:** `revise` stored each as a new row after checking that quotes, citations, populations, applicability and
  pathways were identical and that it passed validation (31 of 31). The owner authorized approval without item-by-item
  sign-off; approving superseded the 31 originals, which stay in the table. Ten bill-page headlines changed, and their
  reviewed keywords (`web/src/lib/headline-keywords.json`) were updated.
- **Future drafts:** prompt `v3.3-2026-12-10` adds rules 15-1 to 15-3; the `language` check runs on every draft.

## Coverage run, Dec. 7, 2026

| | |
| --- | --- |
| Authorization | $100 cumulative recorded spending, from existing credits; no purchase |
| Selection | `select --targets dec7` (choices with no or few published bills: renters, people without stable housing, job seekers, Medicaid, private insurance, the uninsured, limited income, utilities, consumers, taxpayers, drivers, rural, border and coast residents, and seven industries), then `--targets dec7b` (caregivers, pregnancy, retirees, mental health, licensed trades, veterans, drivers, consumers, taxpayers, retail, energy, finance). Bills already attempted were left out of later plans |
| Calls | 363 bills in three batches, four workers, each call refused in advance if recorded spend plus its worst case could pass the batch limit ($95 for batches 1 and 2, $93 for batch 3) |
| Spend | $53.34 in this run; **$92.60** recorded in total. Up to $3.56 more may be unrecorded (four calls cut off by a network timeout), so the run stopped with $7.40 of the authorization unused |
| Result | 343 summaries pass every check. All 343 were published on the owner's bulk approval in chat on Dec. 7, recorded in `review_notes` and not read one by one before approval. 20 rejected |
| Coverage | see [the front page coverage run](product-evolution/09-front-page-edition.md#coverage-run-december-7-2026) |

Rejections: quote attributed to the wrong SECTION (HB 113, HB 1089, HB 1299, SB 49), quote not found (HB 473), unknown SECTION (HB 547, SB 34, SB 42), income not established (HJR 36, SB 225), proposal presented as law (HB 1009, SB 92, SB 227), identity not in the text (HB 286, HB 1219), output cut off (HB 180, HB 362). HB 113, SB 49, SB 225, HJR 36 and HB 180 have now failed in two or three runs and shouldn't be retried without a prompt or validator change.

### Continued: food, individual rights and Medicare

| | |
| --- | --- |
| Why | Groceries and food assistance, Individual rights and Medicare had the fewest bills |
| Selection | Hand-listed from official captions and, for Medicare, bill text: voting access, public information, privacy and anti-discrimination bills; food assistance and food access; the three unsummarized bills whose text names Medicare |
| Calls | 39 recorded calls on 35 bills in five passes (one or two workers). Each call was refused in advance if recorded spend plus its worst case could pass the pass's limit: $96, then $99.10, then $100 after the owner raised the cap to $100 |
| Result | 35 summaries pass every check. All 35 were published on the owner's bulk approval in chat on Dec. 7, recorded in `review_notes` and not read one by one before approval (chosen for: 30 rights, 3 food, 2 Medicare). 4 rejected: HB 174 and SB 110 cut off at the token limit; SB 313 misattributed quotes twice and shouldn't be retried without a prompt or validator change. One call (HB 905) was cut off by a connection reset and not recorded; the bill was summarized on a later pass |
| Spend | $5.80 in this run; **$98.40** recorded in total of the $100 authorized. The run stopped there rather than risk the last $1.60, because unrecorded calls may already have used it |

Five calls in all have been cut off by the network and not recorded, four in batch 2 and one here. If each was billed in full, actual spend is up to $4.45 above the recorded figure at the ceiling price, more likely about $2. The remaining credit can only be checked in the Anthropic Console.

After review, the rights choice was narrowed to the people a bill names: election officers, presiding judges, counties, commissioners courts, offices and organizations no longer match, and person groups the first patterns missed ("Voters", "People eligible to vote", "People who apply for a ballot", "People treated differently because of …") now do.

## Population run, Dec. 5, 2026

| | |
| --- | --- |
| Selection | `select`: 90R bills by relevance to students, technology workers, older adults, people with disabilities and property owners (official subject codes from the impact taxonomy plus caption words), one bill counted once, identical captions skipped. Official records synced first (sync workflow, incremental). |
| Prompt | v3.0 for a 5-bill pilot, then v3.1: cited `population_impacts` (see `docs/impact-filters.md`), sixth-grade wording, no classification of institutions' owners or staff unless their own duties change |
| Calls | 194 bills attempted (plus retries) on `claude-opus-5-5`, four parallel workers capped at $37.30, then one sequential pass to $40 |
| Spend | $32.89 in this run; **$39.27** recorded in total of the $40 authorized. No call was made that could pass the cap |
| Result | 181 bills with a summary that passes every check: 109 published on the owner's bulk approval in chat (recorded in `review_notes`), 72 awaiting approval |
| By target (chosen for / also matching) | students 37 / 52 · technology workers 34 / 41 · older adults 34 / 34 · people with disabilities 40 / 53 · property owners 36 / 50 |
| Unresolved | 13 bills: misattributed quotes (HB 113, HB 732, HB 879, SB 49), a SECTION the bill lacks (HB 529, HB 945), income classified without a quoted income test (HJR 36, SB 225, SB 251), output cut off at the token limit or unusable (HB 180, HB 605, HB 607, HB 1188) |

Older adults had only 34 related unsummarized bills, so its share went to the other targets. Technology workers is
mostly workplace bills (leave, wages, bargaining) because few 90R bills concern technology work directly.

Validator fixes from this run, each re-checked against stored output without new calls (21 summaries recovered):
subsection labels on bill SECTIONs ("SECTION 1(b)"); code or constitutional sections without their own heading
("SECTION 2 (Sec. 11.43(c), Tax Code)", "Sec. 1-b-2"); sentences describing current law ("... Code now requires");
the bill's own LGBTQ+ terms as identity evidence; quotes from the printed caption before SECTION 1.

Reading level: 39 published and 25 pending summaries read above about grade 9 by Flesch-Kincaid (official names and
code titles raise the score). They pass every accuracy check.

## First run, Dec. 4, 2026

| | |
| --- | --- |
| Bills | Directory page 1 after the 90R sync: HB 1366–1373, SB 484, SB 485 (filed Dec. 3) |
| Model calls | 11 (one per bill, plus SB 485 regenerated after a prompt fix) on `claude-opus-5-5` |
| Spend | **$1.1717** of the $10 authorized (recorded per call in `validation.generation`) |
| Automated checks | 10 of 10 current summaries pass. Two first-pass rejections (HB 1368, HB 1371) were validator errors, fixed and re-checked with `revalidate`, no new calls |
| Status | 10 `pending_review`; none published until the owner approves each one |

Validator fixes from this run: deleted wording printed inside brackets (`[[-an-]]`) left a stray `[]` in the amended
reading; citations with a subsection label (`Sec. 2306.1151(a)`) were treated as unknown sections. Prompt v2.1 replaces
a misleading line used when no amended sections were detected (it said the bill amends no code section, which the
SB 485 summary repeated) and tells the model not to describe its inputs. Recurring generation is not enabled: every
run is started by hand with an explicit `--budget`.

## Second run, Dec. 4, 2026

Owner-approved: the next 20 bills in filing order without a summary, inside the same $10 total budget.

| | |
| --- | --- |
| Sync | Manual incremental 90R sync first (run 47395772465, succeeded; no upstream changes) |
| Bills | Directory positions 11–30: SB 477–483, HCR 22, HB 1354–1365; HB 1353 replaced HCR 22 (see below) |
| Model calls | 31: one per bill, plus one regeneration for each of the 10 that failed the editorial check |
| Spend | **$4.1712** this run; **$5.3429** recorded in total, $4.6571 of the $10 left |
| Automated checks | All current summaries pass. Five first-pass rejections and two regenerations were validator errors, fixed and re-checked with `revalidate` (no new calls) |
| Editorial check | 13 pass: HB 1354, 1356, 1357, 1359, 1360, 1361, 1362, 1363; SB 478, 479, 480, 481, 483 |
| Not published | HB 1353, 1355, 1358, 1364, 1365, SB 477, SB 482: the same problem came back after one regeneration (below). HCR 22: resolution |

Validator fixes from this run:

- A deletion right before punctuation left "enrollment , which" in the amended reading, and a deletion split across
  lines (`[[-daily -]` / `[-attendance-]]`) wasn't joined: readings now drop the space before punctuation.
- Text read from a PDF can keep deleted wording as plain brackets ("Texas [Legislative] Redistricting"): one more
  reading drops them (and one keeps them without the brackets, for current-law quotes).
- "If two-thirds of the members of each house vote for it" was flagged as advocacy: "vote for/against" is now flagged
  only when someone is told to vote ("you should vote for", or a sentence that starts with "Vote for").
- "If it became law" was flagged as presenting the bill as law: conditional forms are now ignored.
- Combined citation labels ("SECTION 1 (Sec. 5.0155(b))", "Sec. 320.002, Labor Code (SECTION 1)") now cite the code
  section they name.
- Simple and concurrent resolutions (HR, SR, HCR, SCR) are skipped when planning: they are organized in WHEREAS and
  RESOLVED clauses, which the citation checks can't verify (HCR 22 cited "First RESOLVED clause").

Editorial check. Every statement was compared with the official text by an AI-assisted reviewer (Claude Code), as in the
first run. Problems that came back after one regeneration, so a prompt change is needed rather than another attempt:

- Explaining a term the bill doesn't define as if it did ("executory contract"), while the uncertainties say it's undefined.
- "Stated" affected groups with an extra effect the bill doesn't state.
- "May be appropriated only to the commission" rendered as "spent only by the commission".
- A rule of construction ("may not be construed to prohibit … if") turned into an exclusive test ("but only if").
- Applicability narrowed: "a district that is subject to … on or after the effective date" became "districts that
  become subject".
- Mechanism overstated: an online application "considered … submitted by mail" became "finish registering online";
  a disqualifying contribution amount became a "donation limit".

Prompt `v2.2-2026-12-04` adds rules for each of these (scope and timing words kept exactly, the legal mechanism kept,
rules of construction never turned into "only if", no definitions for undefined terms, every sentence of a "stated"
effect in the text, unreadable dates reported rather than guessed, no added labels, no facts asserted in uncertainties).
The owner approved one more attempt for the seven: 7 calls, **$1.0349**, recorded total **$6.3778**, $3.6222 left.
HB 1353 and SB 477 now pass the editorial check. HB 1355 (a new outside definition), HB 1358 ("first 30 days"),
HB 1364 ("limit"), HB 1365 ("finish registering online") and SB 482 (asserts who pays today) were rejected and are not
retried.

## Audit, Dec. 3, 2026

| Area | State |
| --- | --- |
| Database (`ai_summaries`) | Built. RLS shows only `approved` rows; a trigger supersedes summaries when official text changes. Production has 0 public summaries. |
| Generation pipeline | Built and tested with `StaticProvider` only. Refuses placeholder and PDF-derived text (added in this audit). |
| Validation | 7 automated checks; 11 of 11 evaluation candidates behave as expected. |
| Human review | CLI only (`pending`, `show`, `review`). Approval requires passed validation and current text. |
| Public display | The bill page shows an approved summary as editorial content with one attribution line linking to the method (where AI use is disclosed), apart from official text. No summary block appears when none is approved. |
| Model provider | Claude via the Anthropic API (Dec. 4). Unset by default: `get_provider` raises `NotConfiguredError` without `SUMMARY_PROVIDER` and `SUMMARY_API_KEY`. |

### Remaining before any summary is published

1. **Approval to choose and pay for a model provider** (owner decision; paid service).
2. A provider adapter in `providers.py`, with the key in a server-side secret (`SUMMARY_API_KEY`), never in the web app.
3. A larger evaluation set: at least one real bill per common shape (new chapter, amendment with deletions,
   joint resolution, appropriations section, short caption-only change), run with `--provider` before any generation.
4. Named human reviewers and a written review checklist; the CLI records who approved what.
5. A reviewer interface, or a documented decision to keep review in the CLI.
6. A generation policy: which versions are summarized (for example, introduced and enrolled), and a cost ceiling per run.
7. Editorial sign-off on the AI label and the transparency page section, which today says no summaries are published.
