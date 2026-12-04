# Design system: Administrative Modernism

The web app looks like a well-kept public records office: archive paper, manila folders, filing labels, typewritten documents and rubber-stamped statuses. The look is there to make records easy to scan and trust, not to decorate them. Readability, accessibility and accuracy come first.

Tokens live in [`web/src/app/globals.css`](../web/src/app/globals.css). Components use only the semantic tokens, through Tailwind utilities such as `bg-surface`, `text-ink` and `border-rule`. The product name and official-source links are set in one place: [`web/src/config/brand.ts`](../web/src/config/brand.ts).

## Color

| Foundation | Hex | Use |
| --- | --- | --- |
| Archive paper | `#F3F0E7` | Page background (`--paper`) |
| Manila | `#DCC79D` | Folder tabs, the current stage, selected filters (`--folder`) |
| Printing ink | `#25251F` | Text, strong rules, primary buttons, focus ring (13.5:1 on paper) |
| Administrative red | `#8B3A30` | Help Mode margin rule, stopped-status stamps (6.7:1 on paper, 4.6:1 on manila). Links use the deeper `#7E3229` (7.8:1) |
| Institutional green | `#465747` | Enacted stamps (6.8:1) |
| Filing gray | `#8A8478` | Rules that separate rows or outline figures, notices and tabs (3.3:1 on paper, 3.5:1 on surface). Not for text |

Semantic tokens add `--surface` (records laid on the desk), `--surface-sunken`, `--ink-muted` (`#4E4C44`, 7.6:1 on paper, 5.2:1 on manila), `--control-border` (`#7D776A`, 3.9:1, meets non-text contrast), notice, warning, error and success pairs (each 7:1 or better), stamp tones, Help Mode marginalia (`--help-bg`) and amendment markup colors. Ratios are noted next to each token.

Contrast was re-checked in the December 2026 audit: administrative red was 4.2:1 on manila (fails normal text), filing gray 2.2:1 (borders that identify figures and tabs were too faint) and secondary ink 4.7:1 on manila (passing, no margin). All three were darkened at the token, so every component changed together. See [audits/accessibility-audit.md](audits/accessibility-audit.md).

The selected folder tab carries a 3px ink top edge as well as the manila fill, so selection doesn't depend on a fill difference of 1.3:1.

Color never carries meaning alone: stamps have words, amendment markup is also underlined or struck through, and progress steps have ■/□ marks and screen-reader text.

## Type

**Permanent requirement: TexCivic uses exactly two typefaces, Schibsted Grotesk and IBM Plex Mono.** No other font may be imported, declared or referenced (CSS, inline styles, SVG text, generated images). Both are self-hosted from `web/src/fonts` (latin subset, SIL Open Font License, licenses alongside) through `next/font/local`; no request leaves the site and the build fetches nothing. The social image (`opengraph-image.tsx`) loads the same files. `src/lib/typography.test.ts` fails the build if another family, a font import or a weight above 600 appears, and `e2e/typography.spec.ts` checks that both faces actually load and are applied.

| Token | Family | Use | Never for |
| --- | --- | --- | --- |
| `--font-sans` (`font-sans`, default) | Schibsted Grotesk | Wordmark (`.wordmark`), display and titles, section headings, body, navigation, buttons, forms, Help Mode, tooltips, captions, plain-language summaries | — |
| `--font-meta` (`font-meta`, `.meta`) | IBM Plex Mono | Bill identifiers, session codes, dates and times, document and source references, counts and numerical indexes, technical information, typeset bill text | Sentences, labels, explanatory copy, decoration |

Official PDFs keep their own typography (they are shown in the browser's PDF viewer, never re-set).

**Weights:** 400 for display, titles and body; 500 for headings, navigation and emphasis; 600 only for the wordmark and functional emphasis (`strong`). No 700–900. Italic exists only for Schibsted Grotesk 400.

**Hierarchy comes from scale, not weight.** Tokens in `globals.css`; sizes are `clamp(rem, rem + vw, rem)`, so they follow the viewport and the reader's text-size setting (every bound is in rem).

| Token / class | 320px | 390px | 768px | 1440px+ | Use |
| --- | --- | --- | --- | --- | --- |
| `--text-display` / `.type-display` | 48 | 50 | 74 | 117–120 | The homepage headline only |
| `--text-title` / `.type-title` | 40 | 41 | 58 | 88–96 | One primary title per page (`h1`) |
| `--text-section` / `.type-section` | 28 | 28 | 36 | 48 | Major sections (`FolderSection`) |
| `--text-subsection` / `.type-subsection` | 22 | 22 | 24 | 31–32 | Directory columns, record panels, long-form sections |
| `--text-record` / `.type-record` | 18 | 18 | 19 | 22–24 | Record titles, standing, long captions |
| `--text-figure` / `.type-figure` | 40 | 40 | 44 | 72 | Numerical index ("150 House seats"), IBM Plex Mono |
| `--text-body` | 16 | 16 | 16.5 | 17 | Body |
| `--text-nav` · `--text-small` · `--text-meta` | 15 · 14 · 13 | | | | Navigation · secondary · metadata |
| `--text-document` | 15 | | | | Bill text, IBM Plex Mono |

Display and titles: line height 0.98–1.02, tracking −0.035em to −0.03em, `text-wrap: balance`, left aligned, width held to 21–22ch so lines break as phrases. No fixed-height title containers and no hard-coded line breaks; long words break rather than overflow at 200% text. Body text is held to `--measure` (42rem).

**Not every heading is large.** A page has one title; sections use the section scale; everything inside a section uses record or body sizes. Long captions (over 140 characters) drop from subsection to record size.

## Technical information

Legislative identifiers and references are part of the identity of a record, not clutter to remove. Every bill page keeps,
above the three questions: the identifier (display scale, Plex Mono), the short title when the bill text states one, the
official caption labeled as the Legislature's wording, and a ruled metadata row (session, chamber of origin, filed, latest
action, text version, last checked, status stamp). Search results and directory rows keep identifier, session, caption
and status.

Every technical element must serve identification, classification, navigation, comprehension, verification, comparison
or source attribution. Set them in Plex Mono, aligned in rows or columns under a rule; never scatter codes for effect,
never invent reference numbers, and never present a reviewed editorial title as an official name.

**Statutory references** (`lib/statutes.ts`) are read from the "is amended" and "is repealed" clauses of the version
shown, grouped by code, and placed in "What does it mean?" beside the explanation they support, with a Help Mode note.
**Short titles** are shown only when the text says the Act "may be cited as" one. Neither is inferred.

## Grid, spacing and composition

- Page frame: `--page-max` 96rem (1536px), side margins 16 / 24 / 32px. Titles, directories and figures use the width; reading text stops at `--measure`.
- Columns: 4 on phones, 8 on tablets, 12 from `lg`. Directory pages split 7 / 5; bill pages put the three questions in 8 columns; Sources and transparency puts contents in 3 and text in 8.
- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64, 96px (Tailwind 1, 2, 3, 4, 6, 8, 12, 16, 24). Related label and value: 4. Items in a group: 8–16. Between groups: 24–32. Between sections: 48–64. After a page title: 64–96.
- Grid (`.grid-page`): 4 columns on phones, 8 from 768px, 12 from 1024px, with 16, 24 and 32px gutters, inside the page margins (16, 24, 32px) and `--page-max`. Page sections span whole columns (`col-span-full lg:col-span-8`, `3 + 9` on the Legislature and transparency pages). Lists inside a section repeat the grid's columns and gutters (`IndexRow`: identifier and stamp in the first two columns, caption and dates from column 3), so their lines land on page columns. Rules run the width of the section they head.
- Directory (`/bills`, master-detail): below the search, desktop splits into a compact index (columns 1–4) and a sticky record preview (columns 5–12). Index entries (`DirectoryEntry`): identifier in IBM Plex Mono at 24px, status as plain text, caption clamped to three lines, filing date; the selected entry sits on manila (`bg-folder`), others warm on hover; thin rules inset to the column edge. A plain click on desktop shows the record in the preview without leaving the directory (`PreviewLinks`, capture phase, `?preview=90R-HB1372` in the address so it can be shared); modified clicks, phones and no-JavaScript open the full bill page, which every entry links to. The preview (`RecordPreview`): session, the identifier at title scale, the caption as a regular-weight headline, "Open the full record", standing and stage timeline, the reviewed summary overview if one exists, then compact metadata. Phones get the index only, in natural reading order.
- Masthead (Figma v1): one sticky row on the card color above a 1px ink rule: wordmark, the mono label "Independent · Nonpartisan" (from 1280px), navigation as 14px ink links from 1024px, then Help Mode. Below 1024px a bordered "Menu" button beside Help Mode opens the navigation under the masthead. The current section is set in semibold with a 2px ink rule under the link. No tabs or boxes.
- Homepage modules (`SectionModule`, `LaneList`, `LaneRow` in `components/admin/lane-list.tsx`): every section after the intro is a full-width module: a 2px ink rule, a full-width `type-section` headline, then on desktop a note lane (columns 1–3: context and links, small and muted) and a list lane (columns 4–12). Rows use CSS subgrid, so their lanes are page columns: identifier 4–5, caption or action 6–10, status and date 11–12 (tablet: 1–2, 3–6, 7–8; phone: identifier and status on the first line, caption below). Status there is plain text, not a stamp. The intro is two columns on one baseline: the lead and the primary action ("Explore legislation", a solid button) in columns 1–4, and a compact search (secondary button) in columns 6–10, starting on the caption lane. The intro carries no help slips or notices, so Help Mode never changes its height; coverage is stated once, in the Coverage module. Modules: Recently filed, Became law, Coverage. No module repeats another (filing actions are not listed twice) and none teaches; explanations live in Help Mode and technical sync detail on Sources & Transparency. Modules are separated by 80px (112px desktop).
- Help slips cite outside authorities only, with the date they were checked against them. Slips describing the site itself carry no citation. Help never narrows a reading column in a section already narrower than the page; it sits above the content at full measure instead. `e2e/homepage.spec.ts` checks that every module's edges line up.
- Monospace (IBM Plex Mono) is for identifiers, dates, counts, codes and section numbers only. Sentences, captions and status lines are Schibsted Grotesk, even when they contain a date.
- Help Mode margin notes get their own column only while Help Mode is on (`.help-columns`); with it off, content keeps the section's full width.
- Figures (`Figure`) hold the title rule, graphic, key, readout and caption to one width (`max-w-3xl`).
- Long reference lists show the first few items and fold the rest into a disclosure (`StatuteUnits`, subject lists).
- Hierarchy is set by type, scale, whitespace and alignment. Sections are separated by whitespace. A 1px ink rule opens an index or figure, and 1px hairlines (`--rule`) separate entries. No cards and no nested boxes.
- Removed in this pass and not to be reintroduced: uppercase tracked eyebrow labels, section codes (A, B, 01…), figure numbers, navigation codes, red-bar callouts for ordinary information.

## Components

All in `web/src/components/admin/` unless noted.

| Component | Purpose |
| --- | --- |
| `SiteNav` | Primary navigation: text links, current page in ink with a 2px rule beneath. Replaces the former folder tabs |
| `PageHeader` | The page title (one `h1`), an optional lead and compact metadata. `display` for the homepage only |
| `MetaList` | Label–value pairs as a ruled index; stacks on phones |
| `RecordPanel` | One independently expandable part of "Explore the record" (`<details>` with an `h3`); links to its id open it (`OpenOnHash`) |
| `FilingLabel` | Small sans label for a field or group; sentence case |
| `FolderSection` | A major section: 2px ink rule, section-scale `h2` (or `subsection` in directories), optional aside link |
| `FolderTabs` | Primary navigation as folder tabs; marks the current section |
| `StatusStamp` | Rubber-stamp status in Plex Mono capitals (a stamp is the one place capitals are used); tone from the verified status only |
| `IndexRow` | One bill in a list: identifier, stamp, caption, official filing date, latest action. The whole entry is one link (`.entry-link`): click anywhere, one tab stop, focus ring around the entry, hover darkens the entry's bottom rule and the identifier underline. No card background or border |
| `StageTimeline` | Where a bill stands: a thin line with milestone dots and labels underneath, as an information graphic, not a stepper. Solid dot and ink line for reached stages, hollow dot and muted line for future ones, a slow pulse on the current stage of a bill still moving (none with reduced motion), a stopped-tone dot and "Stopped here" for vetoes. No boxes, hover or pointer. A screen-reader sentence states the current stage; the caption says progress is not guaranteed |
| `ParticipationList` | "How can you get involved?": a lede, then ruled rows under "Open now" and "If it advances" (or "What comes next" when nothing more can happen). Each row is a title in the first column and a sentence with plain links to official sites in the second, on thin rules, with no cards, buttons or promotional calls to action. Future steps are set with a muted title. Links send no referrer. Built only by `participationGuidance()` (`web/src/lib/participation.ts`) |
| `DossierNav` | Sticky in-page index of a bill's sections |
| `ActivityTimeline` | Official actions, worded exactly as the history records them |
| `VersionNav` | Switches bill text versions without losing your place |
| `LegislatorList`, `CommitteeVotes`, `RecordVoteList` | People and votes, with roles linked to definitions |
| `SourceCitation` | Official source link and when we last checked it |
| `SystemNotice` | System conditions. Info is a ruled note; warning, error and success are tinted slips with the right live-region role |
| `OfficialPdf` | A version published only as a PDF: "Open the official PDF" button (44px) and, from 640px up, the PDF in a ruled frame |
| `components/help/*` | Help Mode: toggle, reference notes, inline terms, reading guides ([help-mode.md](help-mode.md)) |
| `components/explanations/ExplanationFrame` | Frame for future reviewed explanations; labeled, cited and visibly separate from official text |

Utility classes: `.link`, `.meta`, `.filing-label`, `.control` (44px form controls with 3:1 borders), `.button`, `.button-secondary`, `.ledger` (faint ruled-paper background, removed in forced-colors mode), `.entry-link` (a link whose `::after` covers its positioned entry, so the whole entry is clickable without nesting links; any control inside the entry needs `relative z-10`), `.stage-pulse`.

Corners are square (2px). There are no shadows, gradients or decorative icons.

## Legislative figures

Seats, chamber composition and votes are always drawn as figures as well as written out. The figures are part of the design system, not decoration. Code: `web/src/components/viz/` and the pure logic in [`web/src/lib/legislature.ts`](../web/src/lib/legislature.ts).

| Component | Shows | Used on |
| --- | --- | --- |
| `Figure` | Numbered frame ("Fig. 02.1"), title, caption with the numbers in words, and sources | Every figure |
| `SeatChart` | One mark per member, as a conceptual semicircle (640px and wider) or a compact grid (phones). Selectable seats with a details panel. Modes: recorded vote, party, participation, district | Record votes, `/legislature` |
| `VoteTally` | Official totals as one bar, with the passage threshold marked when the rule is verified | Every record vote and committee vote with totals |
| `PartyBreakdown` | Recorded votes by party, as a table with a small bar per party | Record votes with a member list |
| `CompositionComparison` | Party composition per chamber across Legislatures, bars of equal length | `/legislature` |
| `Legend`, `Mark`, `MarkDefs` | Shared marks and their key | All figures |

### Two color systems

Party and vote never share a color.

| System | Category | Color | Fill |
| --- | --- | --- | --- |
| Party | Democratic | `--party-dem` #2B5B8F | solid |
| Party | Republican | `--party-rep` #B43A35 | solid |
| Party | Other party | `--party-other` #6A4F7A | dotted |
| Vote | Yea | `--vote-yea` (institutional green) | solid |
| Vote | Nay | `--vote-nay` #7A5410 | hatched |
| Vote | Present, not voting | `--vote-other` #6B665A | open with dot |
| Vote | Absent | `--vote-other` | open |
| Vote | Excused | `--vote-other` | open with slash |
| Both | No member record / not matched | `--viz-none` | dashed outline |

Vote categories each have their own fill as well as their color, so vote figures work in grayscale and for color-blind readers. Democratic and Republican are both solid, at the same size, opacity and weight, so neither party looks visually heavier (decided December 2026). Their hues stay distinct for the common color-vision deficiencies (checked by simulation), but not in full grayscale, so party is never conveyed by color alone: the key labels each party with its count, every seat has an accessible name with its party, the details panel names it, and each figure has an equivalent member table or list. All marks are at least 3:1 against paper. In forced-colors mode the marks keep their fills.

### Rules

- **Never invent votes.** Seats are drawn only from a House Journal member list that adds up to the journal's totals. Otherwise the totals stand alone. A seat without a record is "no member record", never a yea, nay, absence or vacancy.
- **Conceptual layout.** Every semicircle says it is grouped by party and district and is not the chamber's seating chart.
- **Stable positions.** Seats are ordered by party, then district. Switching modes recolors the same seats and keeps the selected one.
- **One seat size.** Every diagram uses the same seat geometry (`SEAT` in `legislature.ts`: pitch 10, radius 4, in SVG units). A chart's width is proportional to its view box (`chartWidthPercent`), measured against the full House, so a Senate seat and a House seat are the same size on screen. Never size a chart to fill its container independently of its seat count.
- **Derived view boxes.** View boxes come from the layout functions, from the furthest reach of any seat including its selection and focus rings (`SEAT.extent`). The baseline sits below the lowest ring. Don't hard-code view boxes or clip SVGs with `overflow`.
- **Rings on top.** Selection and keyboard focus rings are drawn after every seat, so neighbours never paint over them. Seats use the SVG focus ring, not a CSS outline, which an SVG would clip.
- **What was voted on.** Each vote is labeled final passage, second reading, amendment, concurrence, conference report, rule suspension or procedural, from the official wording. Most record votes are not final passage.
- **Thresholds only when verified.** From the Texas Legislative Council's guide: a bill passes by a simple majority, and suspending the three-day rule takes four-fifths of members present and voting. Joint resolutions (two-thirds of all members if they propose a constitutional amendment, otherwise a majority) and amendments (majority on second reading, two-thirds of members present on third) are explained in words with no line, because the record doesn't say which rule applies. Procedural motions, concurrence and conference reports get no threshold.
- **Outcome as recorded.** The result is the official wording ("Amendment tabled"), with a plain explanation. Counts are never used to decide whether something passed.
- **Neutral.** Figures and help describe counts. They never describe motives or positions.

### Interaction

- Seats are SVG elements with `role="button"`, an accessible name ("Buckley, Republican, District 54: Yea") and `aria-pressed`.
- One tab stop per diagram. Arrow keys move between seats (up and down move by row in the grid), Home and End jump, Enter or Space selects, Escape clears.
- The details panel is a polite live region. On phones it sticks to the bottom of the screen while the figure is in view.
- Hit areas are at least 24px (WCAG 2.5.8) at every width. Every figure is followed by a plain list of every member.

## Disclosures and system states

Disclosures are administrative metadata, not banners. One component per job:

| Need | Component | Visible with Help Mode off |
| --- | --- | --- |
| Coverage of the whole site | `CoverageNotice` (accent rule, "Coverage" label, link to `/transparency#coverage`) | Yes |
| Record older than the stale target | `StaleNotice` (warning `SystemNotice`) | Yes |
| Records can't be loaded | `DataUnavailable` (error `SystemNotice`: what happened, what still works, what to do) | Yes |
| Page failed | `ErrorState` (focus moves to the heading, real retry, path to the bill index) | Yes |
| Supplementary source | Inline "Supplementary" label or caption sentence beside the data | Yes |
| Missing item in a record | One sentence where the item would be ("This version's text isn't shown here") | Yes |
| Text read from the official PDF | Left-rule notice with "Read from the PDF" label above the text, linking the PDF | Yes |
| Version published only as a PDF | `SystemNotice` and `OfficialPdf` ([document-availability.md](document-availability.md)) | Yes |
| Why something is missing, definitions | `HelpNote` | No (Help Mode only) |

Copy for all of them follows [editorial-guidelines.md](editorial-guidelines.md). Coverage wording comes from
`config/coverage.ts`; never restate it by hand.

## Layout and interaction

- Mobile first. Tested at 320, 360, 390, 430, 768, 1024, 1440, 1920 and 2560px wide ([responsive audit](audits/responsive-audit.md)).
- Every tap target is at least 44×44px. Accepted exceptions (seat marks, inline links) are listed in the [accessibility audit](audits/accessibility-audit.md).
- A sticky masthead keeps the brand and Help Mode toggle in reach. `scroll-padding-top` keeps in-page links clear of it.
- Focus is a 3px ink outline with a 2px offset on every interactive element.
- Motion is limited to a 160ms fade for help notes, and none at all with `prefers-reduced-motion`.
- Print hides help and navigation.

## Testing

`web/e2e/` holds Playwright tests that run against a built app:

- `responsive.spec.ts`: every page at every width with Help Mode on and off. Checks for no horizontal overflow, no console or hydration errors, and 44px targets.
- `accessibility.spec.ts`: axe-core (WCAG 2.2 A and AA rules) at 390 and 1440px, Help Mode on and off, with every disclosure opened. Also reduced motion and 200% text.
- `graphics.spec.ts`: figure geometry at 14 widths, 200% text, both seat modes, selected and focused seats: no painted shape past its SVG, no baseline through a seat, no overlapping figure parts, no horizontal overflow; House and Senate seats equal in size.
- `figures.spec.ts`: seat counts against records, totals against seats, keyboard selection, modes, mobile grid, thresholds and figure help.
- `help-mode.spec.ts`, `directory.spec.ts`, `dossier.spec.ts`, `system-states.spec.ts`: behavior. See [system-states.md](system-states.md).

```bash
cd web && npm run build && npx next start -p 3400
```

```bash
cd web && npx playwright test
```

The tests use your installed Chrome (`channel: "chrome"`), so no browser download is needed. They never submit reports to production: the report tests run only when `E2E_WRITE_URL` points to an app on a local, disposable database. Outage tests run only when `E2E_UNAVAILABLE_URL` points to an app started with an unreachable database. The suite is not yet part of CI because it needs a running app and database.

## Bill page template

Every bill page uses one composition, whatever its status, summary or length (`components/bill/doc-section.tsx`, `.doc-*` in `globals.css`):

- **Identity:** the oversized mono identifier, the short title or caption, one quiet mono record line (session · chamber · filed · version), and the caption's source. No metadata grid, no status badge.
- **Four primary sections, in order:** What does it mean? · What's the status? · How could it affect you? · How can you get involved?
  - They read as one continuous document.
  - Whitespace separates them: `--space-section` between sections, `--space-block` inside. They have no rules, boxes or accent bars.
  - Reading content sits in columns 1–8 on desktop.
- **Explore the record:** the one secondary disclosure area. Legislative history, authors, votes, bill text, fiscal notes and sources are each a disclosure row. Rules appear here only, because these are dense indexed records.
- **Kept in the primary reading:** essential qualifications (proposed vs law, not legal advice, what a summary covers) and source references.
- **Progress timeline:** the non-interactive timeline with the pulsing current milestone stays in "What's the status?".

## Help Mode (Figma: Help Mode v1, pages 07 and 09)

- **Toggle:** a switch (`role="switch"`, `aria-checked`) with a boxed mono OFF/ON tag. The ON tag is manila.
- **Status strip:** when Help Mode is on, a manila strip under the masthead reads "HELP MODE ON" and says that explanations appear next to what they explain and the official record is unchanged.
- **Slips (`HelpNote`):**
  - A manila-soft slip (12/16/14px padding, 6px between lines). It holds a mono 11px uppercase kicker that names its kind in the kind's color, the term in semibold 14px, one plain 14px sentence, an optional "Learn more" disclosure and the outside source in mono 12px. It has no side rule.
  - The kind sets the kicker's words and color (`helpKind()` in `lib/help/registry.ts`): definition and how-to (kraft), status (ink), when it takes effect (green), proposed (red), where this comes from and why this is missing (ink-soft). Missing data has no fill and a dashed outline.
  - Slips describing the site itself carry no citation.
- **Placement:**
  - On desktop, slips sit in the margin (columns 9–12) beside the section they explain. The margin is reserved with Help Mode off too, so switching never reflows the text.
  - Below desktop, slips sit under the heading of what they explain.
  - Inside disclosures, slips sit inline under what they explain.
- **Terms:** a dotted underline; the definition opens below the term as the same slip.

## Page frame and rhythm (Figma: Help Mode v1, page 08, frames 13–16)

Shared tokens in `globals.css`. Pages use these instead of their own margins, padding or gaps.

| Token | Value | Use |
|---|---|---|
| `--page-inline` | 16px · 32px (≥768) · 64px (≥1280) | Left and right page margin in the masthead, main and footer |
| `--page-top` / `--page-bottom` | 20px · 32px · 40px / 64px | Space between the masthead (or Help strip) and the first line of a page; space after the last line |
| `--space-line` | 6px | Between lines of an index row |
| `--space-stack` | 12px | Title → lead → search → filters; heading → list |
| `--space-row` | 14px | Top and bottom padding of an index row |
| `--space-group` | 32px | Between groups (the search block and the results) |
| `--rail-offset` | 16px | The help rail and the record preview start 16px into column 9, which gives Figma's 48px gap |
| `--control-h` | 48px | Search field and its button |

**Directory:**
- Title, lead and search sit in columns 1–8. The help rail sits in columns 9–12, level with the title.
- The filters stay in a disclosure with no rules around it.
- Results show a count heading, then one mono line: "Showing 1–10 of N · order".
- Freshness ("Last checked …") is part of the coverage line under the title, not repeated above the list.
- **Index row:** the identifier (mono, 20px), the session code (mono, 11px, uppercase) and the status (12px) share one line. Below them come the caption (14px) and the filing date (mono, 12px). Each row has one hairline beneath it.
- The selected row's manila background extends 12px into the gutter on each side, while its text stays on the column edge.
- **Record preview:** the groups are separated by whitespace, with no rules.


## Rule: no accent bars (permanent)

TexCivic never uses decorative vertical accent bars, thick left borders or colored side or top strips. This applies to cards, callouts, notices, Help Mode notes, selected states and section headings.

- Emphasis comes from typography, scale, whitespace, alignment and a restrained background tint: manila-soft for help, the warning, error and success tints for system conditions, and manila for the selected index row.
- Removing a bar never means adding another border, an icon or other decoration in its place.
- **Allowed, because they carry information:**
  - focus outlines;
  - the 2px rule under the current navigation link;
  - the bordered status stamp (legislative status in words);
  - the progress timeline;
  - data-visualization marks, such as the passage threshold line in `VoteTally`;
  - the dashed outline that marks missing data;
  - the 1px ink rule that opens an index;
  - hairlines between entries.
- Enforced by `e2e/fidelity.spec.ts` ("no accent bars"). It fails if any visible element on the main routes has a side border thicker than 1px, or a colored top border of 2px or more outside the allowed list.

## Figma → production component map (Figma file V4wcL2bzXqhitRq1bHBD1g)

| Figma | Production | Treatment |
|---|---|---|
| Masthead (72:8836) | `layout.tsx` header, `SiteNav`, `MobileMenu` | Card color, 1px ink rule, 14px medium ink links, bordered "Menu" on phones; compact sticky height kept so Help Mode stays reachable |
| Help Mode status (72:8850) | `.help-strip` | Manila-soft, manila-deep bottom hairline, mono 11 label, 12px text |
| Help toggle (68:2304) | `HelpToggle` | 44px, 12/6 padding, 20px "?" mark with a 1.5px border, 14px semibold, mono 11 ON/OFF tag (manila when on) |
| Help note (68:2350) | `HelpNote`, `HelpPanel`, `Term` | As above, without the side rule |
| Search field (17:2375) | `.control.control-search` | 48px, 2px ink border, card |
| Select (17:2388) | `.filing-label` + `select.control` | Mono 11 uppercase label, 6px gap, 1px ink box on card, 14px value |
| Button (17:2366/2370) | `.button`, `.button-secondary` | 40px+ (44px touch), 20px padding, 14px semibold, square corners |
| Stamp (17:2323…) | `StatusStamp` | 1.5px rule in the status tone, mono semibold 12px uppercase, 0.1em tracking |
| Bill row (72:8874) | `DirectoryEntry` | Identifier, session and stamp on one line; caption 14px; mono 12px date; 14px padding, 6px gaps |
| Footer (72:8930) | `layout.tsx` footer | 1px ink rule, 20/28 padding, mono 11 label, 12px text in ink-soft |
| Colors (admin/*) | `:root` | paper #f6f2e9, card #fcfaf5, ink #1b1a17, ink-soft #4e4840, manila #e4ce98, manila-soft #f0e3bf, kraft #5e4a2e, rule #c9bfa9, rule-strong #8c8270, green #2f5c40, red #9a2f22 |

Figma typefaces (Inter, Courier Prime) are translated to Schibsted Grotesk and IBM Plex Mono. Titles keep production's oversized regular-weight scale.
