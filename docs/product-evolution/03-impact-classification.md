# 3. Shared legislative impact classification

One classification serves both experiences.

- **Records:** bills, subjects and summaries are stored once.
- **Groups:** one taxonomy of 36 groups and five levels is shared by the summarizer and the web app.
- **Lenses:** personal circumstances and professions are two views over that taxonomy and the official subject codes. They are not a second dataset.

## Layers

```mermaid
flowchart LR
    TLC["Official record<br/>bills.subjects (TLC subject index)<br/>actions, status, versions"]
    SUM["Reviewed summaries<br/>population_impacts with quoted citations<br/>key provisions, effective dates"]
    TAX["taxonomy.json<br/>36 groups · 5 levels<br/>+ lenses: 13 circumstances, 10 professions, 8 implications"]
    IDX["/api/impact-index<br/>same for every visitor, no parameters"]
    LIFE["My life briefing<br/>(in the browser)"]
    WORK["My profession briefing<br/>(in the browser)"]
    BILL["Bill page<br/>why it appears; professional relevance"]
    TLC --> IDX
    SUM --> IDX
    TAX --> IDX
    IDX --> LIFE
    IDX --> WORK
    TAX --> BILL
    SUM --> BILL
```

## Evidence model

Every relationship between a bill and a group, circumstance or profession is one `Evidence` value, and it is always traceable.

| Level | Source | Rule | What the reader sees |
| --- | --- | --- | --- |
| Direct | Reviewed summary | The text names the group and changes its rights, duties, costs or benefits. | "Applies directly", the explanation and the quoted section |
| Conditional | Reviewed summary | It applies only if a condition in the text is met. The condition is required. | "Applies only in some cases", plus the condition |
| Indirect | Reviewed summary | It changes rules for an institution that serves the group. | "Applies indirectly", plus the explanation |
| General | Reviewed summary | It applies to everyone it covers. | "Applies to everyone it covers" |
| Undetermined | Official subject only | The Legislature filed the bill under a subject that names the group, or a program serving it. The text has not been checked. | **Not shown in briefings.** Used only in the bill register's "Who it affects" filter (labelled "not yet checked") and to count bills on Awaiting impact analysis |

What the model does **not** do:

- **No keyword inference.** Matching never searches bill text or captions for words. Briefings match only on reviewed, cited classifications; the Legislature's subject index only organizes qualifying bills and counts the ones waiting.
- **No identity inference.** Sensitive groups (race, sex, gender identity, sexual orientation, immigration status) are not part of any circumstance or profession. The summarizer's checks still require the quoted text to name the characteristic.
- **No inference about the reader.** Selections are circumstances and occupations, never beliefs. They stay in the browser and are not used to rank by engagement.

## Lenses

`taxonomy.json` gains a `lenses` object. Each entry lists:

- `populations`: taxonomy groups whose reviewed classifications carry over;
- `subjects`: official subject codes that name the topic;
- `related`: subject codes for programs that serve it.

**Circumstances (13):**
1. cost of living
2. income and taxation
3. housing and property
4. electricity and utilities
5. groceries and food assistance
6. transportation
7. healthcare and insurance
8. education
9. family and caregiving
10. retirement
11. disability and accessibility
12. employment
13. individual rights

**Professions (10):**
1. healthcare
2. technology
3. education
4. finance and banking
5. retail and hospitality
6. manufacturing and logistics
7. construction and real estate
8. government and public services
9. small businesses
10. independent professionals

**Implications (8)**, used inside a profession:
1. professional licensing
2. industry regulation
3. employment and compensation
4. compliance requirements
5. funding and taxation
6. operational changes
7. workplace protections
8. professional responsibilities

A bill gets an implication for a profession only when **both** are true:
- the bill relates to the profession;
- the bill also carries an official subject that defines the implication.

For example, *Occupational Regulation—Health Occupations* together with healthcare means professional licensing. Professional responsibilities has no subject definition: it can only come from reviewed text. Until a reviewed classification exists, the briefing says so rather than guessing.

## Eligibility for personalized discovery

Added 2026-12-07 at the owner's request: briefings show only bills with complete, cited analysis. One pure function, `assessEligibility` in `web/src/lib/impact/eligibility.ts`, decides it for the public index (both briefings and the overview counts), the bill page and the Awaiting impact analysis page.

A bill qualifies only when the newest approved summary gives all of:

| # | Requirement | Field and test |
| --- | --- | --- |
| 1 | Plain-language summary | `overview.text`, at least 60 characters |
| 2 | Why it matters, for a specific group | at least one `population_impacts` entry: a known taxonomy group, level direct, conditional or indirect (never "general" or "undetermined"), an explanation of at least 40 characters, and a citation |
| 3 | Who could be affected, and how | at least one `affected_groups` entry: a named group, an effect of at least 30 characters, and a citation |
| 4 | Supporting evidence | the citations required by 2 and 3 |
| 5 | Current status | `bills.status` is set |
| 6 | Written from the current text | the summary's `bill_version_id` is the bill's newest version |

Otherwise the bill is waiting, for one reason: no reviewed summary; summary without impact classification; text changed since its summary; or analysis incomplete. Eligibility is computed from the database on every index build (cached for an hour at the edge), so a bill joins briefings automatically once a qualifying summary is approved, and leaves them as soon as the sync records a newer version of its text. No migration or stored flag is needed.

A briefing item shows the reviewed overview, each impact with its level, group, explanation, condition and cited sections, up to three affected groups (the rest on request) with whether each is stated in or reasoned from the text, the first two exceptions and conditions, status, last action, record confirmation date and the official source.

## Freshness and verification

Each item carries:
- `last_synced_at`: when TexCivic last confirmed the record;
- `last_action_date`: the latest official action;
- for reviewed evidence, the bill version summarized.

The database already supersedes a summary when a new version of the text arrives (`supersede_stale_summaries`), so a classification never outlives the text it quotes. The briefing shows "reviewed" only for an approved summary.

## Extending reviewed classification to professions (designed, not run)

Implementing this needs **owner approval for a paid run and for a new prompt version**.

A future prompt version would add `profession_impacts` to the summary schema:

```json
{ "profession": "healthcare", "implication": "licensing", "applicability": "direct",
  "explanation": "…", "condition": null, "citations": [{ "section": "SECTION 2", "quote": "…" }] }
```

The same validators would apply: a quote is required, and the quote must appear in the bill text. Profession ids would come from `lenses.professions`, so the web app needs no change to read them. Nothing is generated by this iteration, and existing summaries are untouched.
