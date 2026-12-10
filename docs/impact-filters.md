# Who it affects: impact taxonomy and directory filters

Status (Dec. 5, 2026): built. Visitors can find bills by the groups of people they could apply to, without an
account, profile or onboarding.

## Taxonomy

One definition, `web/src/lib/impact/taxonomy.json`, is read by the directory (`web/src/lib/impact`) and the
summarizer (`summarization/civictexas_summarize/impact.py`). It lists 36 groups in nine categories (age and stage of
life; school and education; work and business; income; home and household; health, disability and coverage;
identity and background; military and veterans; where you live).

Each bill relates to a group at one of five levels:

| Level | Meaning | Evidence |
| --- | --- | --- |
| Direct | The text names the group and changes its rights, duties, costs or benefits. | Reviewed summary, quoted text |
| Conditional | It applies to the group only if a condition in the text is met (age, income limit, place, date). The condition is recorded. | Reviewed summary, quoted text |
| Indirect | It changes rules for a school, agency, business or program that serves the group. | Reviewed summary, quoted text |
| General | It applies to everyone it covers, this group only as part of the public. | Reviewed summary, quoted text |
| Not yet classified | The Legislature filed it under an official subject about the group (or a program serving it). Its text hasn't been checked. | Official subject terms |

### What is deterministic

The audit (Dec. 5) found every 90R bill (1,838) carries Texas Legislative Council subject terms (978 distinct). Each
group lists the subject codes that name it (`subjects`) and those about programs that serve it (`related`). That
mapping is deterministic and covers every bill, but it only shows that a bill is *related*: a subject such as
"Taxation--Property-Exemptions" doesn't say whether a bill applies to all homeowners, to some, or only to appraisal
districts. Applicability levels come only from reviewed summaries (`population_impacts`), where every entry quotes
the bill text and the automated checks verify the quote.

Safeguards in the checks (`validate.py`):

- `income_not_established`: the income group may only be classified from a quote that sets an income, poverty or
  financial-need test. Income is never assumed.
- `identity_not_in_text`: race and ethnicity, sex, gender identity, sexual orientation and immigration status may only
  be classified when the quoted text names the characteristic.
- `missing_condition`: a conditional classification must state its condition.
- `reading_level` (warning): overview, provisions and explanations above about grade 9 (Flesch-Kincaid) are flagged.
  The prompt asks for grade 6.

Income ranges are not offered as filters: almost no bills set dollar thresholds, so ranges would suggest precision
the record doesn't have. "Households with an income limit or financial need" matches bills that set one.

## Privacy

- Selections live only in React state in `ImpactDirectory`. They are not put in the URL, sessionStorage, cookies or
  any request; the site has no analytics.
- The browser loads `/api/impact-index` once, without parameters, when the panel opens. The response is identical for
  everyone (public bill records and published classifications), cached at the edge for an hour.
- An e2e test (`e2e/impact-filters.spec.ts`) checks the URL never changes and no request carries a chosen group.
- Identity choices on the front page (Identity & community: race and ethnicity, sex, gender identity, religion or
  belief) name a characteristic, never ask which is the reader's, and offer "Prefer not to say". They are stored only
  when both "Remember on this device" and the category's own "Remember these too" are ticked (`stored()` in
  `web/src/lib/edition-preferences.ts`); otherwise they end with the page. They match only classified, cited impacts
  (`population_impacts` on `race_ethnicity`, `women`, `gender_identity`, `religion`), never `named` patterns or
  subjects. The validator requires a quote naming the characteristic (`identity_not_in_text`).

## Coverage, kept apart from absence

Results show how many matches were checked against the bill text and how many are related by subject only. An empty
result says that most bills haven't been checked and subjects don't name every group, rather than "no bills apply".

## Extending coverage

Each new reviewed summary (prompt v3.0+) adds classifications. Summaries approved before Dec. 5 have none: their bills
match by subject until re-summarized. Selection by group for generation: `python -m civictexas_summarize select`.

Identity classifications (Dec. 10, 2026). To serve Identity & community without new generation, seven cited
classifications were added by hand to six approved summaries whose text makes religion or race a basis of a right,
duty or protection (religion: SB 158, SB 457, HB 1360, HB 810, HB 1339, HB 1208; race and ethnicity: HB 1208), with
`revise --add-identity`: existing content must be unchanged, only new sensitive groups may be appended, and each is
validated like any summary (quotes found in the bill text, a quote naming the characteristic) before approval. No
model was called. Bills that only list a characteristic in passing (an appointment clause, a grant's demographic
reporting) were left unclassified.
