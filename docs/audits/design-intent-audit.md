# Design intent audit: Administrative Modernism

Dec. 2–3, 2026. Does the interface still read as a public record, made with restraint, after the credibility pass and
this audit? Rules: [design-system.md](../design-system.md). Findings: [findings register](findings-register.md).

## Principles and how the product holds to them

| Principle | Evidence | Assessment |
| --- | --- | --- |
| The record comes first | Caption under the identifier (F-11); official text in typewriter face; every fact links to its source | Holds |
| Restraint | Subjects collapsed (F-12); one-Legislature comparison removed (F-26); no decoration added | Holds |
| Filing system metaphor | Folder tabs, filing labels, stamps, ledger rules; active tab now has an ink top rule as well as the manila fill | Holds |
| Neutral color | Party is solid blue and solid red at equal weight (F-05); vote colors never use red or blue; status stamps use green, red and ink | Holds |
| Nothing by color alone | Party named in every key, label and table; votes have patterns; selection has system colors in forced colors | Holds, except achromatopsia relies on labels (F-19) |
| Honest states | Outage, stale, missing text, PDF-only and placeholder states each have plain wording and Help Mode notes | Holds |
| Typography carries hierarchy | Grotesk for interface, typewriter for official text, mono for metadata; no new faces | Holds |

## New components in this pass

| Component | Design decision |
| --- | --- |
| "Read from the PDF" notice | Same left-rule notice as other annotations; admin-red filing label; states the limitation and links the PDF |
| Official PDF reader | Primary ink button "Open the official PDF" (44px) above a ruled frame; the frame only from 640px up because embedded PDFs on phones are worse than the phone's own viewer |
| Record vote details | Disclosure keeps the summary line visible; full figure renders on first open |
| Active folder tab | 3px ink top rule, so the active tab isn't shown by fill color alone |

## Token changes

| Token | Before | After | Reason |
| --- | --- | --- | --- |
| `--admin-red` | #963f35 | #8b3a30 | 4.5:1 on manila (F-01) |
| `--ink-muted` | #55534a | #4e4c44 | Wider margin on manila |
| `--filing-gray` | #a9a396 | #8a8478 | 3:1 for component boundaries (F-02) |
| `--party-rep` | #b03a2e, hatched | #b43a35, solid | Owner decision: equal visual weight (F-05) |

The palette reads the same at a glance; the reds are slightly deeper and rules slightly firmer.

## Drift to watch

- Help Mode notes are the main source of visual noise when on; keep them beside what they explain (F-22 moved some).
- The missing-record seat outline next to the Republican bloc (F-29) is the one place the figure can still mislead.
