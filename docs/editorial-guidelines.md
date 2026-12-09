# Editorial guidelines

How the site speaks. These rules apply to every page, notice, Help Mode entry, error message, figure caption and
metadata field. Design rules live in [design-system.md](design-system.md); Help Mode authoring rules in
[help-mode.md](help-mode.md).

## Reader

Write for an adult Texan who has never read a bill. Assume no knowledge of legislative procedure, and no interest in how
the site is built. A reader should understand any sentence on first reading.

## Voice

Professional, plain, direct, neutral and evidence-based. Confident about what the record shows; explicit about what it
doesn't.

| Do | Don't |
| --- | --- |
| "Passed the Legislature — not law yet" | "Big win for HB 2!" |
| "Checked against official records every three hours, not in real time." | "Real-time legislative intelligence" |
| "Senate member votes are not included." | "Senate votes coming soon!" |
| "This version's text isn't shown here." | "We haven't ingested this document yet." |
| "Legislative records can't be loaded right now." | "Database connection failed (ECONNREFUSED)." |

## Rules

1. **State what exists.** Describe only features that work today. Never present a plan as a feature. If a limitation
   matters, state it as a present fact ("is not included"), not as a promise ("coming soon", "yet", "will be").
2. **No development vocabulary in the interface.** Avoid: prototype, proof of concept, MVP, beta, demo, sample
   application, early version, phase, backend, database, ingestion, sync job, loaded, stored, framework names. Prefer
   "records", "checked against the official source", "not included", "not shown here".
3. **Never conceal a limitation.** Coverage, freshness, missing documents, missing votes, supplementary sources and
   failures stay visible with Help Mode off. Keep them short and place them next to what they affect.
4. **Never fabricate credibility.** No invented history, partners, endorsements, user counts, awards, accuracy
   percentages or review processes. Every claim on the transparency page must be checkable in the code, the data or
   the workflows. When a process depends on a person (for example reviewing reports), describe it without promising a
   response time.
5. **Never imply government affiliation.** No seals, flags, "official" in our own name, or wording that suggests the
   State endorses the site. "Official" is reserved for the Legislature's own records.
6. **Proposed is never law.** Use the status vocabulary in `web/src/lib/status.ts` and `lib/help/status-guidance.ts`.
   "Filed", "passed the House", "passed the Legislature" and "became law" are different things. Effective dates are
   quoted from the official history, never calculated.
7. **Neutral framing.** No adjectives that judge a bill, party or legislator. No predictions. Present records in the
   order and wording the source uses. Party is a supplementary attribute, labeled with its source.
8. **Attribute.** Every fact links to its source. Supplementary data (Open States) is labeled wherever it appears.
9. **Failure messages answer three questions:** what happened, what still works, what to do next. No stack traces,
   error codes or infrastructure terms; diagnostics go to server logs. A support reference (the error digest) may be
   shown as "If you report this, include reference …".
10. **AI and interpretation.** Label any content that isn't official text: Help Mode notes cite their source and review
    date. Plain-language summaries are drafted with AI, checked automatically against the official text and approved
    before publication. On bill pages they read as
    editorial content under "What does it mean?" and "How could it affect you?", with one attribution line (the
    version summarized, "checked against the official text", the publication date and a "How summaries are made"
    link). The summary interface never mentions AI, models or automated generation, in text, tooltips or metadata;
    the use of AI, the checks, the review and the limits are described only on Sources & Transparency
    (`#summaries`). Never describe a summary as written by a person or as professionally or legally reviewed.
    Citations and stated uncertainty stay with every summary.

## Mechanics

- Sentence case for headings, buttons and labels.
- Active voice, present tense, short sentences. Contractions are fine.
- Dates as "Dec. 3, 2026"; times with a time zone where shown.
- Bill identifiers as the Legislature writes them: "HB 2", "SJR 1", with the session ("89R") where ambiguous.
- Numbers: numerals for counts ("148 of 150"), words for one through nine in prose.
- "Texas Legislature Online" is named in full the first time on a page.
- Link text says where it goes ("How records are updated"), never "click here".

## Naming

The product name is temporary. Never type it into a component: use `BRAND` from `web/src/config/brand.ts`. Coverage
and update frequency come from `web/src/config/coverage.ts`; the transparency page path and label from `TRANSPARENCY`.
Changing those files updates every page title, footer, Help Mode source and notice. The social preview image
(`web/src/app/opengraph-image.png`) is artwork with the name drawn in, so a rename also needs a new image.
