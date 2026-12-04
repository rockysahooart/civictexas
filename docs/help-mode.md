# Help Mode

Help Mode adds reference notes, definitions and reading guides next to the records. It is for people who don't know how the Texas Legislature works. With it off, the app shows the records alone. Essential facts (status, whether a bill is law, effective dates, sources) never depend on Help Mode.

## How it works

- **Preference.** A first-party cookie, `ct_help=on|off` (one year, `SameSite=Lax`, `Secure` on HTTPS). No account, no server storage, no tracking. The default is off.
- **Server-rendered.** The root layout reads the cookie and renders `<html data-help="on|off">`, so the first HTML a visitor receives is already correct. There's no flash and no hydration mismatch.
- **Always in the page, shown by CSS.** Help content is rendered on the server with class `help-only` (or `help-off-only` for the plain version of an inline term). `html[data-help="off"] .help-only { display: none }` hides it, which also removes it from the accessibility tree.
- **Switching changes one attribute.** The toggle (`components/help/help-toggle.tsx`) flips `data-help` on `<html>` and writes the cookie. It doesn't navigate, refetch, re-render the page, reset forms or move the page. Before switching it notes the element at the top of the reading area and scrolls by however far that element moved, so the reader stays on the same line. A polite live region announces the change.
- **Reachable everywhere.** The toggle sits in the sticky masthead with `aria-pressed`. Printing hides help notes.

These behaviors are covered by `web/e2e/help-mode.spec.ts`: server rendering from the cookie, no requests, unchanged URL, filters, typed text and reading position, persistence, keyboard use and hidden-when-off.

## What it shows

| Kind | Component | Where |
| --- | --- | --- |
| Reference notes | `HelpNote` | Beside searches, filters, status, history, documents, votes and system notices |
| Inline definitions | `Term` | Legislative words in labels and sentences. A button in Help Mode that opens the definition in place; Escape closes it. Never hover-only |
| Reading guides | `HelpPanel` | "How to read a bill" and the list of sections in the current text |
| Status guidance | `statusGuidance()` | Where the bill stands in law, what the current stage means, and what the record doesn't show yet |
| Participation | `HelpNote` with `guide.involved` and `involve.*` ids | Beside "How can you get involved?": what each kind of participation is (legislators, contacting offices, committees, hearings and testimony, House public comment, bill alerts, the Governor's decision, agency rulemaking, amendment elections). Each note appears once, at the first step it explains |
| Recovery help | `HelpNote` with `system.*` ids | Outages, stale data, missing text or votes, partial coverage and report problems |

## The registry

All explanations live in one typed list: [`web/src/lib/help/registry.ts`](../web/src/lib/help/registry.ts). Components look entries up by id (`helpEntry("term.enrolled")`); an unknown id throws, so a typo fails the build and the tests. Components never write their own explanations of the legislative process.

```ts
type HelpEntry = {
  id: string;         // stable; never reuse or rename
  term: string;       // as it appears in the interface
  short: string;      // one sentence, shown inline
  long?: string;      // optional, shown on request
  source: { label: string; url: string };
  contexts: HelpContext[];
  reviewed: string;   // ISO date last checked against the source
};
```

The registry has 51 entries:

- **Terms:** filed, referred, committee substitute, amendment, engrossed, enrolled, introduced, passed, enacted, vetoed, effective date, author, coauthor, sponsor, cosponsor, fiscal note, legislative session, record vote, caption, joint resolution, companion and subjects.
- **Guides:** status and history.
- **Reading:** bill structure, amendment markup, repealers, the effective-date clause and versions.
- **Search:** bill numbers versus keywords, filters and empty results.
- **System:** stale data, unavailable data, errors, offline, coverage, missing text, missing votes, reports, and party and district.
- **Figures:** how seats are drawn, party affiliation, what was voted on, reading the marks, vote classifications, votes needed, whether it carried, votes and the bill's status, why a vote may have no seats, and chamber composition.

### Sources

- Texas Legislative Council, [Glossary of Legislative Terms](https://tlc.texas.gov/docs/legref/glossary.pdf)
- Texas Legislative Council, [The Legislative Process in Texas](https://tlc.texas.gov/docs/legref/legislativeprocess.pdf)
- Legislative Budget Board, [Fiscal Notes](https://www.lbb.texas.gov/Fiscal_Notes.aspx)
- This project's [Sources and transparency page](https://civictexas-seven.vercel.app/transparency), for how our own records work

### Adding or changing an entry

1. Write it from one of the sources above, or another official Texas source, and cite it on the entry.
2. Keep `short` to one plain sentence. Say what a thing is; don't predict outcomes or give legal advice.
3. Set `reviewed` to today's date.
4. Run `npm test` in `web/`. The tests check unique ids, a source on every entry, valid dates and that every required term exists.

### Accuracy rules

- Status guidance is derived only from the verified status and the official action history (`lib/help/status-guidance.ts`). It never predicts whether a bill will pass.
- "Enacted" means signed or became law without a signature. It is not the same as "in effect".
- Effective dates are quoted from the official history ("Effective on 9/1/25", "Effective immediately", "See remarks for effective date"). They are never calculated. The default effective date (the 91st day after adjournment) is explained but not applied to any bill.
- A committee report version may or may not be a committee substitute, so it gets the general explanation of versions instead of a guess.
- Joint resolutions are described as proposed constitutional amendments that need voter approval. Simple and concurrent resolutions are described as never becoming law.

## Get involved

The fourth core section of a bill page, "How can you get involved?", is built by `participationGuidance()` in `web/src/lib/participation.ts`. It is deterministic: no generation, no paid services. Inputs are the bill's status and type, its chamber, its session's official start and end dates, its committee referrals, the hearings listed in the official history, and its authors and sponsors.

- **Open now vs. if it advances.** Steps are split into what someone can do today and what becomes possible only if the bill moves. When nothing more can happen (vetoed, died, enacted, resolution adopted), the section says so instead of listing future steps.
- **Hearings only from the record.** A hearing is named, with its date, only when the official history has a "Scheduled for public hearing on . . ." action in the chamber the bill is in, dated today or later. Otherwise the section says no upcoming hearing is listed and points to the official meeting notices.
- **Session timing.** Before a session convenes (prefiled bills), no committee or hearing is offered, and the official start date is shown. After a session's official end date, nothing on the bill is offered.
- **Joint resolutions** never go to the Governor; they go to voters. Simple and concurrent resolutions don't change law.
- **Official resources only.** Every link is in `OFFICIAL` and was opened and read on `PARTICIPATION_REVIEWED`. House witness registration and the House public comment form are described as the House describes them; Senate testimony points to the committee's notice and clerk, because the Senate publishes no equivalent procedure page. Re-check the links and wording each session and update the date.
- **Neutral and private.** Every step works the same whether you support or oppose a bill. Nothing is collected: contacting officials happens on their sites, and links send no referrer.

## Plain-language summaries

Reviewed summaries (`web/src/components/summary-view.tsx`) carry citations, stated uncertainties and one `Attribution` line (version, checked against the official text, publication date) linking to Sources & Transparency, which is the only place the use of AI is described. Help Mode content is not AI-generated and stays separate from summaries.
