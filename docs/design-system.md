# Design system: A02 · Public Records Office

**The definitive visual reference is the Figma frame set "A02 · Public Records Office" (file V4wcL2bzXqhitRq1bHBD1g).** Production reproduces its typography, palette, grid, spacing, navigation and component treatments. Production keeps its own information architecture, copy, legislative data and features; where A02 has no equivalent (Help Mode, the record preview, legislative figures), the A02 language is extended rather than mixed with other explorations. Sections below that predate A02 still hold where they don't conflict with this one.

### A02 at a glance

- **Palette (Editorial Cobalt, December 2026):** paper `#FAFAF8`, light blue `#E6EDF9` (folder band, selected fills), cobalt `#254FA0` (navigation, links, focus, selection), text in one cool grey family at one saturation: titles and headers `#16191D`, body copy `#515A67` (medium grey), secondary text `#5E6978`; strong rules and control outlines `#242E3B`. See [Color](#color). Links in running text are cobalt, underlined; links that are the item in a list of bills are ink until hover or focus (see [Links](#links-december-2026)).
- **Header:** paper, 1px ink rule; 67px on phones, 70px from 1280px; sticky. The TexCivic mark (`LogoMark`, 28px tall, in ink: a T whose bar springs into a capitol arch over three columns, closed by a C; also the favicon, `app/icon.svg`), the wordmark (Inter Medium 24); on wide screens the freshness chip (1px ink box, green square, red when a check is overdue); the Help Mode switch on every width.
- **Folders (primary navigation, `config/folders.ts`):** folder tabs on the light-blue band from 768px: For you, All bills, Legislature, Calendar and About (no letters; Sources and transparency opens under About), set in IBM Plex Mono 16, the only place that face is used. Chrome-like shape: rounded upper corners (10px); closed tabs a shade deeper than the band, label in secondary text; the open tab is the page's own paper and runs into the page through concave curves at its feet, its label cobalt. No border, shadow, gradient or icon. Below 768px a manila folder bar (the current page's name + "Menu") opens the same list, then Sources and transparency. Tabs are 44px tall.
- **Page title (`PageHeader`):** the headline and a 16px lede up to 45rem, 12px apart. No kicker by default: the folder tab already says where you are, so a kicker only repeated the title.
- **Section heading (`.section-head` + `.type-section`):** Inter 24 under a 1px hairline (`--rule`; a 2px ink rule until the December 9, 2026 density pass). Heads page sections: home registers, Legislature chambers, About sections. `.section-head--plain` drops the hairline where a page has more sections than five dividers can carry (Sources and transparency).
- **Part label (`.part-bar`):** a 16px medium label under a 2px ink rule, no fill (it was a black bar). Heads tools and supporting material: "Search request", "Part E · Explore the record".
- **Case record sheet (`.record-sheet`), open:** no box or card fill. A 2px ink rule opens it and a 1px ink rule closes it; rows and cells are divided by filing-gray hairlines; text sits on the column edge; each cell a capital label over its value. Used for a bill's identity, its status row and the directory preview. Never a box inside it.
- **Ledger register (`LaneList`/`LaneRow`, `[data-register]`):** the same shape as a directory entry. Under its section heading, each entry closes on a hairline: underlined bill number (Inter Medium 24) and session in 200px; the official caption in Source Serif 4 16/1.5; stamp and last action in 260px. Columns are aligned by whitespace, not divided by rules. Phones stack the columns.
- **Directory entry (`DirectoryEntry`):** identifier, session and stamp on one line; the caption in the serif; the filing date. From desktop up each entry is a card (`.bill-index`: white, 16px corners, 20/24px padding, 12px apart), with an ink hairline edge under the pointer; phones keep hairlines between entries. **The selected entry** (the one in the preview, desktop only) has a 2px cobalt edge, its identifier drops the underline, and an "In preview →" label points across to the preview. `data-selected` and `aria-current` mark it.
- **Notice (`SystemNotice`):** a medium 16px title that says what happened, then 16px body. Information notices are plain text; warnings, errors and confirmations are outlined 1px in their tone (warning on help yellow). The title carries the meaning, so tone is never the only signal. Never a side strip.
- **Definition rows (`MetaList`):** a 16px medium label in a 160px column, Inter 16 value, 12px padding, filing-gray hairline under each row.
- **History table (`ActivityTimeline`):** ink rule on top, a capital header row, No. / Date / Where / Action.
- **Tab rows (`VersionNav`, the bill section index):** links on a filing-gray hairline; the current one is ink on a 2px ink underline, the rest muted. No boxes, no fills.
- **Catalog label (`.catalog-label`):** a dashed-rule hairline, Inter 13 (subjects).
- **Footer:** `#eee6d3`, 1px ink rule on top, two columns with labels and 16px text.


The web app looks like a well-kept public records office: archive paper, manila folders, filing labels, typewritten documents and rubber-stamped statuses. The look is there to make records easy to scan and trust, not to decorate them. Readability, accessibility and accuracy come first.

Tokens live in [`web/src/app/globals.css`](../web/src/app/globals.css). Components use only the semantic tokens, through Tailwind utilities such as `bg-surface`, `text-ink` and `border-rule`. The product name and official-source links are set in one place: [`web/src/config/brand.ts`](../web/src/config/brand.ts).

## Color

| Foundation | Hex | Use |
| --- | --- | --- |
| Paper | `#FAFAF8` | Page background and the open folder tab (`--paper`) |
| Light blue | `#E6EDF9` | Folder band, chosen options, selected rows, text selection (`--light-blue`, `--folder`, `--select-soft`). 1.13:1 against paper, so it is never the only sign of a state |
| Cobalt | `#254FA0` | Navigation, links, focus ring, primary buttons, checkboxes and selected controls (`--cobalt`, `--link`, `--focus`, `--select`). 7.4:1 on paper, 6.6:1 on light blue; white on cobalt 7.8:1. Hover deepens to `#1B3B7A` (10.3:1) |
| Heading text | `#16191D` | Titles and headers: h1–h6, the display and heading type roles, anything at the 24 or display size (`--ink-heading`). 16.9:1 on paper |
| Body text | `#515A67` | Body copy, medium grey (`--ink`, December 8, 2026). 6.7:1 on paper, 5.9:1 on light blue |
| Secondary text | `#5E6978` | Metadata, closed tabs, secondary lines (`--ink-muted`), a step lighter than body copy. 5.3:1 on paper, 4.7:1 on light blue and the card tint |
| Strong rules | `#242E3B` | Section rules and control outlines (`--rule-strong`, `--control-border`). 13.1:1 on paper |

The three text inks (December 8, 2026) share one hue (215°) and one saturation (12%) and differ only in lightness, so titles, reading text and metadata are set apart by how dark they are. Headings take `--ink-heading` in the base layer, so a link's cobalt, a status colour or a muted label inside a heading still wins; `.toc-link` inherits the colour of what it sits in. `e2e/typography.spec.ts` checks every page: the `h1` is near-black, no heading is in the body grey, and no paragraph is in the heading ink.
| Administrative red | kept | Help Mode margin rule, stopped-status stamps |
| Institutional green | kept | Enacted stamps |

**Cobalt means interface.** It marks where you are, what you can press and what you chose, and nothing else: not party, not status, not decoration. Two exceptions, both the owner's choice, set words of a page title in cobalt and nothing else about them: the front page headline's "you" (Dec 8, 2026) and up to two keywords in a bill page's headline (Dec 9, 2026; see [Keywords in the bill headline](#keywords-in-the-bill-headline-december-2026)). The Democratic party colour is an azure (`--party-dem` `#2E86C1`, hue 204 against cobalt's 220, about twice cobalt's lightness) and is used only as a seat or bar fill, always beside its written label, so a party figure never reads as a control.

Semantic tokens add `--surface` (records laid on the desk), `--surface-sunken`, `--ink-muted` (`#4E4C44`, 7.6:1 on paper, 5.2:1 on manila), `--control-border` (`#7D776A`, 3.9:1, meets non-text contrast), notice, warning, error and success pairs (each 7:1 or better), stamp tones, Help Mode marginalia (`--help-bg`) and amendment markup colors. Ratios are noted next to each token.

Contrast was re-checked in the December 2026 audit: administrative red was 4.2:1 on manila (fails normal text), filing gray 2.2:1 (borders that identify figures and tabs were too faint) and secondary ink 4.7:1 on manila (passing, no margin). All three were darkened at the token, so every component changed together. See [audits/accessibility-audit.md](audits/accessibility-audit.md).

The open folder tab differs from the closed ones by shape (it joins the page through its feet) and colour (cobalt label), so selection doesn't depend on the 1.1:1 fill difference. In forced-colours mode every tab gets a system-colour outline.

Color never carries meaning alone: stamps have words, amendment markup is also underlined or struck through, and progress steps have ■/□ marks and screen-reader text.

## Type

**Inter and Source Serif 4; IBM Plex Mono for the core tabs only (December 2026).** TexCivic uses **Inter** as the system face and **Source Serif 4** only where the serif adds editorial meaning: the Legislature's own words. **IBM Plex Mono** (400) sets the five navigation tabs, For you, All bills, Legislature, Calendar and About (`.folder-tab`, and the phone folder bar's `.folder-bar__current` and `.folder-bar__tab`), through the one `--font-nav` token, at the body size. No other font may be imported, declared or referenced (CSS, inline styles, SVG text, generated images), and monospace is used nowhere else: not for identifiers, dates, labels, stamps, tables, figures or bill text. Numbers that must line up use Inter's tabular figures (`tabular-nums`). All three faces are self-hosted from `web/src/fonts` (latin subset, SIL Open Font License, licenses alongside) through `next/font/local`; no request leaves the site and the build fetches nothing. The social preview is fixed brand artwork, `web/src/app/opengraph-image.png` (1200×630, also served as `twitter-image.png`), not generated from these fonts. `src/lib/typography.test.ts` fails the build if another family, a capital utility, a font import, a weight other than 400 or 500 (or 700 off the page title), or `--font-nav` outside the tab rules appears, and `e2e/typography.spec.ts` checks that the faces actually load, that captions are set in the serif, that the tabs and only the tabs render in the monospace face, and that nothing renders in a capital face.

This replaces Figma's original three faces (Inter, IBM Plex Mono, Courier Prime). The A02 roles stay; only their face changed. Plex Mono returned in Editorial Cobalt for the navigation tabs alone.

| Token | Family | Use | Never for |
| --- | --- | --- | --- |
| `--font-sans` (`font-sans`, default) | Inter | Everything: wordmark, headlines, section headings, body, navigation, buttons, forms, labels, identifiers, dates, figures, status stamps, Help Mode, plain-language summaries | — |
| `--font-serif` (`font-serif`, `--font-document`) | Source Serif 4 | The official caption (`.type-caption`, `.type-official`), the official bill text (`BillText`) | Headlines, labels, interface text, our own explanations |

Official PDFs keep their own typography (they are shown in the browser's PDF viewer, never re-set).

**Three sizes, two weights (December 2026).** Every piece of text on every page is one of three sizes, defined once as rem tokens in `globals.css` (`:root`) and exposed to Tailwind as `text-display`, `text-heading` and `text-body` (the default Tailwind size scale is cleared, so `text-sm`, `text-lg`, `text-small` and arbitrary `text-[…]` sizes don't exist). Because they are rem, every size follows the reader's browser text size and zoom. Each size carries its own line height (a whole number of 4px baseline units) and tracking; there are no fluid `clamp()` sizes or component-level overrides.

| Token | Size | Line height | Tracking | Use |
| --- | --- | --- | --- | --- |
| `--font-size-display` (`text-display`) | 3.75rem (60px); 4.5rem (72px) from 1440px, except bill headlines; 2.5rem (40px) below 768px; the front page headline 25% larger from 768px | 64px (76px; 44px) | −0.03em | Page titles only: the one page title (`.type-display`, `.type-title`, Helvetica Bold) |
| `--font-size-heading` (`text-heading`) | 1.5rem (24px) | 32px | −0.01em (serif 0) | Section headings (`.type-section`), the four questions (`.type-pillar`), every bill card's headline, featured, standard or compact, at every width (`.type-headline`, regular), bill identifiers and numbers (`.type-identifier`, `.type-bill-number`), figures (`.type-figure`), the wordmark, the official caption in Source Serif 4 (`.type-caption`) |
| `--font-size-body` (`text-body`) | 1rem (16px) | 24px | 0 | Everything else: reading text, ledes, official captions in lists (`.type-official`), bill text, metadata (`.meta`: secondary ink and tabular figures, never a smaller size), navigation, buttons, forms, labels, sub-headings, Help Mode |

Below 768px the display role steps down to 40px so a title's longest word ("Legislature") fits a 320px screen; it is the same role and token. From 768px the scale is 60 / 24 / 16, and from 1440px the title rises to 72/76 for more contrast with the 24 and 16 sizes (the owner's choice, December 8, 2026). A bill's headline is a sentence of up to about 210 characters, so it keeps 60/64 at every desktop width: at 72, 50 of 583 headlines ran to five or six lines at 1440px, against 10 at 60. The front page's typed headline is the one title set larger than the display size, and the only one that may be (the owner's choice, December 9, 2026): 25% larger from 768px, 75/80 and 90/95 from 1440px (`.front-intro__title` redefines the display tokens on itself, as `.bill-header__headline` does); on phones it keeps 40/44.

**Weights** are tokens too: `--font-weight-regular` (400) for reading and secondary headings, `--font-weight-medium` (500) for primary section headings, labels, identifiers and the few places emphasis carries meaning. **Bill listings** (the owner's choice, December 9, 2026) have two weights of their own, through their own tokens and nowhere else: `--font-weight-semibold` (600) for a bill's title (every bill card's headline, every For you preview's, All bills' entries) and `--font-weight-light` (300) for its description and record (the reason, its "As someone who…" and "What this means for you" openings, who it is relevant to, the featured card's summary, and the record line: number, standing, dates, in secondary ink). So a list scans bill by bill, and the record sits below both. Labels inside a card ("Relevant to", "Also relevant to you") and its actions keep their weights; serif captions stay at 400. By topic keeps its title-only entries regular under each topic's medium name, which heads the list. In the heading outline a bill title is an entry, not a section: semibold under any heading, told from a section heading by its place and wording. Inter is loaded at 300, 400 (with italic), 500 and 600. **Page titles** (the display role, `.type-display` and `.type-title`, one per page, the front page's typed headline included) are set in **Helvetica Bold** (the owner's choice, December 8, 2026): `--font-title` (`"Helvetica Neue", Helvetica, Arial, sans-serif`, the reader's own system face, never downloaded) at `--font-weight-title` (700), tracked `-0.03em`. Tests allow 700 and the title face only on that role. Inter is used at 400 and 500 (and 300 and 600 in bill listings only), Source Serif 4 and IBM Plex Mono at 400 only (the open folder tab is marked by its shape and cobalt, not weight).

**Hierarchy** comes from the contrast between the display size (60, 72 from 1440px), 24 and 16 and from composition, not more styles: one display-size title per page and nothing else at that size; 24px section headings (medium) and every bill card's headline (regular), told apart by weight and place; heading weights that alternate down the outline (below); column spans and position (the featured story across both columns of stories, every other story in one); proximity and negative space (the spacing scale in "Negative space"); and colour (secondary ink for metadata and supporting text). Bold is never a substitute for a level. Headlines use `text-wrap: balance`; long words break rather than overflow at 200% text. Chart marks drawn in SVG viewBox units (seat numbers) and the generated social image are graphics, not text styles.

**Heading weights (December 9, 2026).** Below the page title, a heading's weight comes from its place in the page's outline, so a section and its subsections never share a weight and the headings alone give the reading order, at every width (no weight is set in a media query or by state):

| Role | Weight | Examples |
| --- | --- | --- |
| Page title (`h1`) | 700, Helvetica Bold | Every page's one display title |
| Primary section heading (every `h2`) | 500 | The front page's sections, a bill's four questions and "Official record", the directory's bill count, the preview's identifier, the Legislature's chambers, the calendar's sections, About, Sources and transparency, Bills not yet analyzed |
| Secondary heading (an `h3` under a primary heading) | 400 | The five categories of For you, "By topic", a summary's "Main changes", "What you can do now", the record rows ("History", "Sources"), a bill number in the directory, the calendar's next event, "After that", agenda months and the dialog's parts |
| A heading under a secondary heading | 500 | "Bills on home & family" under its category, a topic ("Home and property") over its bills, an action ("Find who represents you") under its group |
| Bill headline (`.type-headline`) | 400 | Every "This bill would…" headline, at any level; the heading over a list of them is 500 |

The roles map to classes: `.type-pillar`, `.type-section` and `.type-identifier` are medium; `.type-subsection` and `.type-record` (the 16px sub-heading and record row) are regular. Where a class is used one level away from its usual role, the element carries `font-normal` or `font-medium` (`type-section font-normal` for "By topic", the preview's "Summary" and the calendar's next event; `type-subsection font-medium` for a topic and the calendar's two notes). Open or closed is never shown by weight: a For you category stays regular when open (medium only when it holds choices, open or closed), and its chevron, `aria-expanded` and the circumstances under it say it is open. One state is outside the outline: in stage 3 the bills for everything chosen sit under a medium heading ("46 bills"), because a heading over bill headlines is always medium; the bill titles under it are semibold, as entries rather than sections. Labels that are not headings (figure titles, notice titles, the footer's lead lines, field labels) keep their medium weight. `src/lib/typography.test.ts` checks the role classes and that no heading's weight changes with state; `e2e/typography.spec.ts` checks, on every main page at 390, 1440 and 2560, that every `h2` is medium and that each heading's weight differs from its parent heading's. The page-by-page audit is in `docs/audits/heading-weight-audit.md`.

`src/lib/typography.test.ts` fails if a stylesheet or component sets a size other than the three tokens, uses a removed size, leading or tracking utility, a weight other than the two tokens, or `font-semibold`/`font-bold`. `e2e/typography.spec.ts` checks the computed sizes and weights on every main page at a 16px and a 20px root, that each has its display-size title (60, or 72 from 1440px), and that phones set titles at 40px without overflow.

## Technical information

Legislative identifiers and references are part of the identity of a record, not clutter to remove. Every bill page keeps,
above the four questions: the identifier (display size, Inter Medium), the short title when the bill text states one, the
official caption labeled as the Legislature's wording, and a ruled metadata row (session, chamber of origin, filed, latest
action, text version, last checked, status stamp). Search results and directory rows keep identifier, session, caption
and status.

Every technical element must serve identification, classification, navigation, comprehension, verification, comparison
or source attribution. Set them in Inter with tabular figures, aligned in rows or columns under a rule; never scatter codes for effect,
never invent reference numbers, and never present a reviewed editorial title as an official name.

**Statutory references** (`lib/statutes.ts`) are read from the "is amended" and "is repealed" clauses of the version
shown, grouped by code, and placed in "What does it mean?" beside the explanation they support, with a Help Mode note.
**Short titles** are shown only when the text says the Act "may be cited as" one. Neither is inferred.

## Grid, spacing and composition

- Page frame: `--page-max` 96rem (1536px), side margins 16 / 24 / 32px. Titles, directories and figures use the width; reading text stops at `--measure`.
- Columns: 4 on phones, 8 on tablets, 12 from `lg`. Directory pages split 7 / 5; bill pages put the three questions in 8 columns; Sources and transparency puts contents in 3 and text in 8.
- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64, 96px (Tailwind 1, 2, 3, 4, 6, 8, 12, 16, 24). Related label and value: 4. Items in a group: 8–16. Between groups: 24–32. Between sections: 48–64. After a page title: 64–96.
- Grid (`.grid-page`): 4 columns on phones, 8 from 768px, 12 from 1024px, with 16, 24 and 32px gutters, inside the page margins (16, 24, 32px) and `--page-max`. Page sections span whole columns (`col-span-full lg:col-span-8`, `3 + 9` on the Legislature and transparency pages). Lists inside a section repeat the grid's columns and gutters (`IndexRow`: identifier and stamp in the first two columns, caption and dates from column 3), so their lines land on page columns. Rules run the width of the section they head.
- Directory (`/bills`, master-detail): from desktop up the search, Filter and sort and Find bills by who they're relevant to sit in columns 1–5 as one group of ruled rows, and below them the page splits into a compact index of cards (columns 1–5) and a sticky record preview card (columns 6–12). Index entries (`DirectoryEntry`): identifier at 24px, status as plain text, caption clamped to three lines and held to the measure, filing date; the selected card has a 2px cobalt edge and an "In preview →" label. A plain click on desktop shows the record in the preview without leaving the directory (`PreviewLinks`, capture phase, `?preview=90R-HB1372` in the address so it can be shared); modified clicks, phones and no-JavaScript open the full bill page, which every entry links to. The preview (`RecordPreview`): session, the identifier at title scale, the caption as a regular-weight headline, "Open the full record", standing and stage timeline, the reviewed summary overview if one exists, then compact metadata. Phones get the index only, in natural reading order.
- Masthead (Figma v1, 72:8936): 120px on phones and 128px from 1024px, on the card color above a 1px ink rule, with one centred row: the wordmark (Inter Medium 24), the capital label "Independent · Nonpartisan" 8px after it (from 1024px), navigation as Inter Medium 16 ink links 32px apart, then Help Mode 32px after. Below 1024px a bordered "Menu" button beside Help Mode opens the navigation under the masthead. The current section is set medium, as Figma's "Current" folder tab is; no underline, tab or box. While reading, the masthead folds to a 60px bar (`--masthead-h`) without script: the header sticks with a negative top (`--masthead-h − --masthead-rest`) and the row sticks 8px from the top inside it, so Help Mode is always in reach. With enlarged text it scrolls with the page.
- Front page (December 9, 2026, three stages of one experience; `components/edition/front-stage.tsx`): **1 · Introduction** alone; **2 · Choices**, in its place, the five categories closed and nothing about bills; **3 · Bills**, by stage 2's action "View 12 relevant bills", the bills of everything chosen alone: the page begins with "46 bills", the categories are out of sight, and "Change what you chose" returns to them in stage 2 to refine (the owner's choices, Dec 9, 2026). Stages 2 and 3 replace the introduction at the top of the page and hold the first screen (`min-height` of the window below the masthead), so the reader never scrolls between them; the shared edition follows below (on phones and tablets, below the introduction and stage 3 only: see "Phones: less scrolling"). The address carries the stage: `/` for the introduction, `/#your-edition` for the choices and bills, pushed by the action, so Back returns to the introduction and other pages' links to `/#your-edition` land on the choices. Between stages a 280ms cross-fade (view transitions, where the browser has them and motion is welcome), in which the categories glide to their place beside the bills. Without script every part shows in order, as a plain page. **1 · Introduction** (`components/edition/front-intro.tsx`, December 9, 2026 redesign): one composition, in this order: the date (with the pause button), the filing cabinet (see "Filing cabinet" below), the typed headline, one sentence, "Plain-language summaries of Texas bills, checked against each bill’s text. Nothing you choose leaves this browser.", and one action, "Find bills for you". The parts are set close (8-16-16-16px on phones, 16-24-24-32 from tablets, a little more on screens 1080px tall). On phones the action sits flush with the column's right edge, 16px under the sentence, so the headline and sentence start on the left, the cabinet is centred and the action ends on the right (the owner's choice, Dec 10, 2026); from tablets it stays on the left, under the text and the group is centred in the window below the masthead, its tabs and the page's top padding (`--intro-above` plus `--page-top`), so no category, statistic or story competes in the first screen. The action always ends at least 48px above the fold (the owner's choice: a conservative gap, clear of a browser's floating toolbar), held by the introduction's 48px bottom padding; a short window (≤ 480px tall) drops the minimum height. **Phones:** the cabinet is the focal point (the owner's choice), centred and as large as the window allows: by height, `(height − 532) / 312` stepped every 2rem (131px tall at 390×664, an iPhone with Safari's bars; 300px at 390×844), smaller below 375px, where a sentence takes a fourth line (`(height − 576) / 312`); and by width at most 80-90% of the column and the old loader's 1.3. **Tablets:** the cabinet supports the headline, above it with its cube on the column's left edge, as large as the window's height allows with the action 48px above the fold, up to the old loader's 1.3 (1.1 at 768×1024). The headline is 25% larger than the display size from 768px (75px; 90px from 1440), and its measure is 8.4em at every width (three lines each), so all three sentences take the same lines and the held box has no spare line. **Desktop and wider** (from 1024px; the owner's choice, Dec 9, 2026): a two-column composition centred in the page. The date, headline, caption and action are on the left, as wide as the headline's measure (630px; 756px from 1440). The cabinet is on the right, 3–8rem away, as large as its column allows and up to the height of the text beside it, so the two carry equal weight (scale 0.95 at 1024, 1.3 from 1152, 1.5 from 1280, 1.65 from 1440, 1.75 from 1600; about 470–500px tall from 1440 against a 485–500px text group). Both columns share one centre: the cabinet spans every row of a grid whose first and last rows are `1fr`, so the shorter column sits on the other's middle. The source order (date, cabinet, headline, caption, action) is unchanged, so reading and tab order are too. The action moves to stage 2 at the top of the page and focus to the choices' heading, "What applies to you?"; without script it is a plain link to `#your-edition`. **2–3 · For you** (`components/edition/discovery.tsx`, `.discover` in `globals.css`) is one component: five categories ("Home & family", "Health & wellbeing", "Money & everyday life", "Work & business", "Identity & community", `lib/impact/areas.ts`), each a button with `aria-expanded`; a category holding choices says so, open or closed, by its title in medium weight and a filled count with a dot ("● 2 chosen", light-blue fill). All five are closed on arrival, including for a returning visitor, and each opens and closes only when the reader says so: opening one never closes another (the owner's choices, Dec 9, 2026). Choices persist when a category closes. An open category's header stays under the masthead while its circumstances scroll (`position: sticky`), so it can be closed from anywhere in them. The 28 circumstances are first-person native checkboxes ("I rent, or lack stable housing"); Identity & community (December 10, 2026) is the exception: four characteristics, named and never claimed ("Race and ethnicity", "Sex", "Gender identity", "Religion or belief"), then "Prefer not to say", which chooses nothing and clears the others, under one line, "Laws that address these, for anyone. We don’t ask which is yours, and nothing here leaves this browser." When "Remember on this device" is on, the category adds its own "Remember these too", off by default: without it identity choices last only as long as the page (`stored()` in `edition-preferences.ts`). They match only bills whose reviewed summary classifies an impact on that group with a quote naming it (no name patterns, no official subjects); chosen = the tick, a light-blue fill and a medium-weight label. A field's jobs or the three regions appear under their circumstance once it is ticked ("Narrow to your job (optional)"), never as a second accordion. Bills appear only in stage 3 (the owner's choice, Dec 9, 2026): one list of what everything chosen finds, in every category together. The way there is one cobalt primary button, shown as soon as something is chosen: "View 12 relevant bills" ("View 1 relevant bill"), counting the distinct bills everything chosen finds and updating as the choices change. On phones and tablets it is fixed to the bottom of the screen (`position: fixed`; the owner's choice, Dec 9, 2026), full width inside the page's margins, over the page colour with a short fade above it and at least 1rem (or the safe-area inset) clear of the home indicator and the browser's toolbar. It stays whatever the scroll and whichever category is open, and goes only when the reader moves to the bills or clears every choice; while it shows, the page keeps room for it at its end (`body` padding), so it never covers the footer's last line; from 1024 it sits under the categories in their column at its own width, held at the bottom edge the same way only when an open category runs past the fold. Pressing it closes every category and moves to stage 3, which begins at the top of the page with the bills' heading ("46 bills"), focused, the line "For: …" and a secondary button, "Change what you chose". Closing categories by hand is not the step. When the choices find no analyzed bill, no action is offered: a plain line says "No analyzed bills match what you chose yet." with a link to the bills not yet analyzed; while the bills load it says "Finding bills…", and if they can't be loaded, the error and Try again take its place. The line under the heading reads "Open a category and tick what applies." in stage 2 and "Open a category to change what you chose." in stage 3. "Change what you chose" returns to stage 2, every category closed and marked, focus on "What applies to you?" and the action counting the choices again; clearing every choice returns to stage 2 too. Stage 2 from 1024px is one column as wide as the introduction's text (630px; 756px from 1440), centred in the page. Stage 3 is the bills alone at every width: on phones and tablets one column, from 1024 across the page, two to a row, on the same left edge as "What's happening in Texas". The categories are hidden (`display: none`) and the section's heading is kept for screen readers only, so "46 bills" keeps its place in the outline; Clear all, Remember, the privacy line and "About these results" follow the list. The bills' heading says how many and what produced them ("46 bills", "For: I rent, or lack stable housing"); with nothing chosen there is no list and no empty results, and unticking the last choice takes it away (announced as "Nothing chosen. No bills shown."). Four bills first, then six more in place per "Show more" (focus moves to the first new bill). A preview (`.preview`) is the "This bill would…" headline (its link covers the whole preview), one reason ("As someone who rents:" and the first sentence of the reviewed reason, with the named group for a named match, and "Only in some cases." for a conditional one) the standing ("HB 1381 · Proposed, not law") and, last, "View full bill →" in the interface's cobalt at the label weight: text and a small arrow, no button (the owner's choice, Dec 9, 2026). It is not a second link: it names what the preview's one link does, and that link covers it, so a click or tap anywhere in the preview opens the bill's page with one tab stop per bill, the whole preview being the touch target. In two columns the reason takes a shorter preview's spare height, so side-by-side previews end on the same line; under the pointer the line darkens and the arrow moves 2px (not with reduced motion); summaries, history, citations and participation stay on the bill page. A polite live region announces "46 bills match what you chose." in stage 2 and "46 bills for what you chose." in stage 3 when the reader changes a choice or presses the action, never on arrival. Under the categories: Clear all (n), Remember on this device, the privacy line and "About these results" (coverage, not yet analyzed, related bills not yet analyzed). The view (open categories, whether the bills were shown, how many, scroll position and the bill opened) is kept in the module's memory for the tab, never in storage; the address carries only the stage. Back from a bill restores it and focuses that bill, a frame after the router brings `#your-edition` into view. Choices are kept as before (`edition-preferences.ts`, key `texcivic.edition.v2`, only when remembered); a returning visitor finds stage 2 with the categories closed and marked and the action counting their bills. "New bills for you" and "Since your last visit" belong to stage 3 and show under it. Matching is unchanged (`matchChoices`, `choices.ts`). After For you: new bills and developments since the last visit (with choices), "What's happening in Texas" (`public-edition.tsx`, server-rendered story cards), laws taking effect and search, each a `.split` (heading in columns 1–4, content in 5–12). Each story card (`story.tsx`) is ordered what could change (headline) → who it's relevant to → status → identifier, official caption in the serif and the official source. The front page's sections are opened by space, scale and alignment alone: `.section-head` draws no rule there (`.doc-flow--edition`). `e2e/edition.spec.ts` covers the first screen at five widths, the action and Back, no bills in stage 2 and the counted action held at the bottom of a phone's screen, stage 3 at the top with focus on the bills' heading, stage 3 as the bills alone and "Change what you chose" returning to stage 2, the zero-result line, "View full bill →" on every preview (last, cobalt, opening the bill, no second link) and side-by-side previews ending level, the action's place under the categories on desktop, the chosen markers, the sticky open header, the centred stage 2 on desktop, the announcement, persistence, Show more focus, Back restoration, privacy, remembering, stage 3 two to a row from 1024, touch targets, refinements and axe; `e2e/homepage.spec.ts` checks the shared edges and the order inside a story.
- Help slips cite outside authorities only, with the date they were checked against them. Slips describing the site itself carry no citation. Help never narrows a reading column in a section already narrower than the page; it sits above the content at full measure instead. `e2e/homepage.spec.ts` checks that every module's edges line up.
- Outside the navigation tabs there is no monospace. Identifiers, dates, counts, codes, labels and section numbers are Inter (tabular figures where numbers line up). Sentences, captions and status explanations are Inter, even when they contain a date.
- Help Mode margin notes get their own column only while Help Mode is on (`.help-columns`); with it off, content keeps the section's full width.
- Figures (`Figure`) hold the title, graphic, key, readout and caption to one width (`max-w-3xl`). No title or caption rule since the density pass: the title, space and the caption's secondary ink frame the figure. The seat readout is a sunken tint panel from 640px (phones keep its top rule, because it sticks over the figure).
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
| `RecordPanel` | One independently expandable part of the official record (`<details>` with an `h3`); links to its id open it (`OpenOnHash`). No rule between parts: the 56px rows and their + / − marks set them apart |
| `More` (`components/more.tsx`) | The one progressive-disclosure pattern: "Read more", "Show 7 more groups". A native `<details>` whose toggle moves to the end of what it revealed and says "Show less". See [Information density](#information-density-december-2026) |
| `FilingLabel` | Small sans label for a field or group; sentence case |
| `FolderSection` | A major section: a 1px hairline, section-scale `h2` (or `subsection` in directories), optional aside link |
| `FolderTabs` | Primary navigation as folder tabs; marks the current section |
| `StatusStamp` | Rubber-stamp status in Inter Medium capitals (a stamp is the one place capitals are used); tone from the verified status only |
| `IndexRow` | One bill in a list: identifier, stamp, caption, official filing date, latest action. The whole entry is one link (`.entry-link`): click anywhere, one tab stop, focus ring around the entry, hover darkens the entry's bottom rule and the identifier underline. No card background or border |
| `StageTimeline` | Where a bill stands: a thin line with milestone dots and labels underneath, as an information graphic, not a stepper. Solid dot and ink line for reached stages, hollow dot and muted line for future ones, a slow pulse on the current stage of a bill still moving (none with reduced motion), a stopped-tone dot and "Stopped here" for vetoes. No boxes, hover or pointer. A screen-reader sentence states the current stage; the caption says progress is not guaranteed |
| `ParticipationList` | "How can you get involved?": a lede, then rows under "What you can do now"; "If the bill moves forward" follows one step away as a `More` continuation (or "What comes next" when nothing more can happen). Each row is a title in the first column and a sentence with plain links to official sites in the second, on thin rules, with no cards, buttons or promotional calls to action. Future steps are set with a muted title. Links send no referrer. Built only by `participationGuidance()` (`web/src/lib/participation.ts`) |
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
| `SeatChart` | One mark per member, as a conceptual semicircle (640px and wider) or a compact grid (phones). Selectable seats with a details panel. Modes: recorded vote, party, participation, district, and status (previews only) | Record votes, `/legislature` |
| `VoteTally` | Official totals as one bar, with the passage threshold marked when the rule is verified | Every record vote and committee vote with totals |
| `PartyBreakdown` | Recorded votes by party, as a table with a small bar per party | Record votes with a member list |
| `CompositionComparison` | Party composition per chamber across Legislatures, bars of equal length | `/legislature` |
| `Legend`, `Mark`, `MarkDefs` | Shared marks and their key | All figures |

**90th Legislature preview** (December 10, 2026; `lib/legislature-preview.ts`, `data/legislature-90-preview.json`, built by `scripts/legislature_90_preview.py`). Until member records for the 90th are stored, `/legislature` offers the 90th beside the 89th: the switch reads "89th Legislature" and "90th Legislature" with a quiet outlined "Preview" label (`.preview-tag`, body size, medium, the text's own colour), and the preview opens with "90th Legislature · Preview" and one sentence on what it shows. Expected members come from the Secretary of State's election-night returns for November 3, 2026 (the snapshot's update time and SHA-256 are in the data file). They aren't certified: each chamber canvasses its own members' returns on its first day, January 12, 2027. Every seat has one status: Re-elected, Member-elect, Continuing (a senator not on the 2026 ballot, from our 89th records), Result not confirmed (a race within 1% of the votes cast on those returns, or a reported recount: HD 61), or Expected to open (a sitting senator elected to statewide office on the same returns: SD 14, SD 16). The last two carry no name and no party and are drawn as "Not yet known" in every mode; nothing is guessed. The returns' "(I)" mark isn't applied consistently, so a winner who is the seat's sitting member by name counts as re-elected, and members seated mid-term whom our 89th records miss are listed in the script with a source (SD 9). The seat chart opens on Status; Party and District stay available; the member list adds Status and "Held now by". The 89th stays the default until January 12, 2027; from that day the preview is the default, and once 90th member terms are stored (`getLegislaturesWithMembers()` returns 90) the preview steps aside on its own and the page shows the record, with no code change. Rebuilding: save the results page, export the 89th terms, run the script, and review the printed unconfirmed and opening seats. `e2e/legislature-preview.spec.ts` covers the switch, statuses, unknown seats, seat details, fit and axe.

### Two color systems

Party and vote never share a color.

| System | Category | Color | Fill |
| --- | --- | --- | --- |
| Party | Democratic | `--party-dem` #2E86C1 (azure, distinct from cobalt) | solid |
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
- Motion is limited to a 160ms fade for help notes, the front page headline's typing and the filing cabinet's looping 5 s take above it, and none at all with `prefers-reduced-motion`.
- Front page headline (`components/edition/typewriter-headline.tsx`, `lib/typewriter.ts`, `.typewriter` in `globals.css`): three sentences typed in turn in one place, in the display style: "What could change for you in Texas?", "Explore legislation relevant to your life." and "Know what’s being proposed on your behalf." Each is typed left to right (70ms a character), held for 2.6s, deleted to nothing (35ms a character), and after a 0.5s rest the next is typed; after the last, the first. No fade, slide or easing: only characters appear and disappear. The word "you" is set in cobalt as it is typed (the owner's choice, Dec 8, 2026: the reader the headline speaks to), an exception to cobalt being for the interface only; "your" is not marked. The cursor is a 2px rule in secondary ink that takes no width; it is solid while typing and blinks on and off while a sentence is held. Every sentence is laid out invisibly in one grid cell, so the box is always the tallest sentence's height at the current width and text size and nothing below it moves; the sentence being typed is laid out in full with its rest invisible, so its balanced line breaks never change as it types. The server renders the first sentence in full, so the headline is never empty on arrival or without JavaScript. Screen readers hear one stable `h1`, "Explore legislation relevant to your life." (visually hidden text; the typing layers are `aria-hidden`). With `prefers-reduced-motion` that sentence is shown still, with no cursor, and no timers run. Typing pauses while the headline is off screen or the tab is hidden. The reader can stop it: a 24px round icon button at the end of the date line, before the headline in reading and tab order (two bars, or a triangle when paused, in secondary ink; its accessible name and tooltip are "Pause the animation" and "Play the animation"; its target is 44px on touch screens). Pausing completes the sentence being typed and holds it with no cursor, and holds the cabinet's looping take; it is not shown with reduced motion or without script, where nothing moves (WCAG 2.2.2). Each sentence sits at the foot of the box. The introduction (`components/edition/front-intro.tsx`, `.front-intro`) is one left-aligned column at every width (the cabinet centred over it on phones), and from 1024px that column sits beside the cabinet, the two centred in the page together: the date, the cabinet, the headline, then the caption and the action. `e2e/headline.spec.ts` checks the order, the stable box at 390–3440px, the accessible name, reduced motion, pausing, the introduction's single left edge and the wrapping rule for each sentence.
- Print hides help and navigation.

## Testing

`web/e2e/` holds Playwright tests that run against a built app:

- `responsive.spec.ts`: every page at every width with Help Mode on and off. Checks for no horizontal overflow, no console or hydration errors, and 44px targets.
- `accessibility.spec.ts`: axe-core (WCAG 2.2 A and AA rules) at 390 and 1440px, Help Mode on and off, with every disclosure opened. Also reduced motion and 200% text.
- `graphics.spec.ts`: figure geometry at 14 widths, 200% text, both seat modes, selected and focused seats: no painted shape past its SVG, no baseline through a seat, no overlapping figure parts, no horizontal overflow; House and Senate seats equal in size.
- `figures.spec.ts`: seat counts against records, totals against seats, keyboard selection, modes, mobile grid, thresholds and figure help.
- `wide-layout.spec.ts` and `section-index.spec.ts`: the wide editorial frame from 1280 to 3440px, and the sticky bill section index (see below).
- `headline-keywords.spec.ts`: the cobalt keywords in a bill page's headline (see "Keywords in the bill headline").
- `density.spec.ts`: at most five dividers a page, the More pattern (toggle at the end once open, hash links open a section), and what each page keeps in view (see "Information density").
- `wrapping.spec.ts`: no single-word last lines on any page template at 390, 768, 1440 and 1920px (see the permanent rule below).
- `help-mode.spec.ts`, `directory.spec.ts`, `dossier.spec.ts`, `system-states.spec.ts`: behavior. See [system-states.md](system-states.md).
- `filing-cabinet.spec.ts`: the filing cabinet in the front page's introduction (see "Filing cabinet" below): no page is covered, the introduction's order, the take and its rest frame, reduced motion, pausing, no layout shift, and its size, place and fit at ten sizes from 320×568 to 3440×1440, sampled through the whole take.

```bash
cd web && npm run build && npx next start -p 3400
```

```bash
cd web && npx playwright test
```

The tests use your installed Chrome (`channel: "chrome"`), so no browser download is needed. They never submit reports to production: the report tests run only when `E2E_WRITE_URL` points to an app on a local, disposable database. Outage tests run only when `E2E_UNAVAILABLE_URL` points to an app started with an unreachable database. The suite is not yet part of CI because it needs a running app and database.

## Bill page template

Every bill page uses one composition, whatever its status, summary or length (`components/bill/doc-section.tsx`, `.doc-*` in `globals.css`). **The four questions are the page's spine.**

- **Identity (A02 case record sheet):** the breadcrumb ("← All bills" or "Back to your results"), then one sheet: a facts row (Session · Measure · Filed · Text version), then the identifier (`.type-identifier`, 24px; the display-size page title when the bill has no summary yet) beside the official caption (Source Serif 4, 24px, with a stated short title first when the text has one) and the source line. The identifier and caption sit side by side from 1440px and stack below. With Help Mode on, the caption slip and the "Official record" slip sit in the margin. When a summary leads the page, the official caption and short title sit behind "Official caption" (`More`), with the Texas Legislature Online link beside it in view; without a summary the caption is the lede, as before.
- **Section index (`DossierNav`):** A02 segmented tabs, A–E, sticky under the header, anchored to the four questions and the record. It scrolls sideways on phones.
- **The main sections, in order:** What it would do · Who it’s relevant to · Where it stands · What you can do · Official record.
  - Each has a plain heading (`.type-pillar`, 24px medium) and no letter or number. The header leads with the summary's plain-language headline when there is one, with the identifier, measure and session in one line above it.
  - All four share one left edge (column 1) and the same space above (72 → 88 → 112px) and below the heading (24 → 32px), so the rhythm is identical on every bill.
  - No cards, accent bars, dividers, icons or containers distinguish them: scale, whitespace and alignment do.
- **Part B status row:** a record sheet with the large stamp, upright, then the "As of" date, the explanation, the "In effect?" answer (its label green once enacted, red when it did not become law; no box), the stage checkboxes (`StageTimeline`: a 14px ink box crossed once reached, Inter 16; the current stage is medium and says so) and the latest official action at reading size.
- **Part E Official record:** deliberately quieter. A hairline heads it, and no rule divides its parts; legislative history (A02 history table), authors, votes, bill text (segmented version tabs), fiscal notes and sources (definition rows) are each a disclosure. Supporting information stays progressively disclosed.

## Help Mode (Figma: Help Mode v1, pages 07 and 09)

- **Toggle:** a switch (`role="switch"`, `aria-checked`) with a boxed capital OFF/ON tag. The ON tag is manila.
- **Status strip:** when Help Mode is on, a manila strip under the masthead reads "HELP MODE ON" and says that explanations appear next to what they explain and the official record is unchanged.
- **Slips (`HelpNote`):**
  - A manila-soft slip (12/16/14px padding, 6px between lines). It holds a 16px kicker that names its kind in the kind's color, the term in medium 16px, one plain 16px sentence, an optional "Learn more" disclosure and the outside source, all at 16px. It has no side rule.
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
| `--page-inline` | 20px · 32px (≥768) · 64px (≥1280) · fluid to 120px (≥1440) | Left and right page margin in the masthead, main and footer |
| `--page-top` / `--page-bottom` | 20px · 32px · 40px / 64px | Space between the masthead (or Help strip) and the first line of a page; space after the last line |
| `--space-line` | 6px | Between lines of an index row |
| `--space-stack` | 12px | Title → lead → search → filters; heading → list |
| `--space-row` | 14px | Top and bottom padding of an index row |
| `--space-group` | 32px | Between groups (the search block and the results) |
| `--rail-offset` | 16px | The help rail and the record preview start 16px into column 9, which gives Figma's 48px gap |
| `--control-h` | 48px | Search field and its button |

**Directory:**
- Title and lead sit in columns 1–8; the search, Filter and sort, and Find bills by who they're relevant to take columns 1–5 (`.directory-controls`, December 8, 2026), the width of the list under them. The help rail sits in columns 9–12, level with the title.
- Filter and sort and Find bills by who they're relevant to are disclosures on adjacent rows, a 1px hairline above each and under the last.
- Results show a count heading, then one 16px line in secondary ink: "Showing 1–10 of N · order".
- Freshness ("Last checked …") is part of the coverage line under the title, not repeated above the list.
- **Index card:** the identifier (Inter Medium, 24px), the session code and the status (16px, secondary ink) share one line. Below them come the caption (serif 16px) and the filing date (16px, secondary ink). From desktop up each is a white card with 16px corners, 12px apart; on phones each row has one hairline beneath it.
- The selected card has a 2px cobalt edge, its identifier drops the underline, and an "In preview →" label sits at the end of its first line.
- **Record preview:** a white card with 16px corners in columns 6–12 holding the record sheet; the redundant "This is proposed legislation" line is left out under "Proposed, not law".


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
  - the 1px ink rule that opens an index, and A02's 2px ink rule over a ledger register (`[data-register]`);
  - hairlines between entries;
  - A02's black part bar, which is a heading, not an edge.
- Enforced by `e2e/fidelity.spec.ts` ("no accent bars"). It fails if any visible element on the main routes has a side border thicker than 1px, or a colored top border of 2px or more outside the allowed list.

## Rule: wide editorial layout (permanent)

Desktop and wider screens are composed for their width, never a phone layout stretched or boxed in the middle. Phones (below 768px) keep the A02 mobile frame unchanged; 1440 is the A02 desktop frame.

- **Frame.** One left edge for header, page and footer. Outer margin: 20px phones, 32px tablets, 64px from 1280, then growing with the screen (88px at 1920, 120px from 2560). Content is capped only at 3200px including margins, so super-ultrawide screens keep at least 240px of margin. Tokens: `--page-inline`, `--page-max`.
- **Grid.** One 12-column editorial grid from 1024px up, ultrawide included (4 columns on phones, 8 from 768px), with 16 / 24 / 32 / 40px gutters (`--grid-gap`; 48px from 2560). `.grid-page`, `.doc-section`, the For you feed and the edition all use it, so every page lands on the same lines. Tailwind adds `3xl` (1920) and `4xl` (2560) breakpoints.
- **Widths come from spans.** `--col` is one column of the grid and `--span-2` … `--span-8` are N columns plus their gutters (`globals.css`, `:root`). No component has a width of its own: every max-width is a span or a reading width, and reading widths are spans too:
  - `--measure` (body copy), `--measure-title` (titles and captions) and `--measure-wide` (summaries, tables of text) are 6 / 7 / 8 columns at 1024, 5 / 6 / 7 at 1280, 4 / 5 / 6 at 1600, 3 / 4 / 5 at 2080 and 2 / 3 / 4 from 2800, which keeps 16px body text at about 45–75 characters a line. Below 1024 they are 42 / 37 / 48rem, capped by the screen.
  - So a paragraph, its heading's rule and the column it sits in start and end on the same column lines. Where sections sit side by side they share the grid by whole columns: About's `.measure-grid` sets as many across as a reading width allows (two of 6 columns, three of 4, four of 3), and Sources from 1920 flows in newspaper columns exactly one reading width wide (4, 3, then 2 columns), so its rules and text share both edges.
- **Compositions adapt as width grows,** they don't just stretch:
  - *Home:* the introduction (one block centred in the page, as wide as the headline's longest line, filling the first screen); then For you: the categories and circumstances in columns 1–4 and the open category's bills in 5–12 at every desktop width (`--aside-span`, `--main-start`). The front page's later sections (`.split`) put their heading in the sidebar's columns and their text in the reading area's, so every section shares the same two lines. "By topic" sets two themes a row in the reading area at every width.
  - *Edition spans:* a section's stories are in exactly two columns at every desktop width (`StoryGrid`, `.edition__stories`): the featured story (`.edition__lead`) across all 8 columns of the reading area, every other story (`.edition__briefs`) in 4, two by two. Ultrawide screens never add a column: they bring wider gutters and, from 2880px, where a standard card could hold two reading widths, its explanation beside the rest (the featured card's arrangement), while the featured card sets its relevance and record side by side in its second column, every column on the grid's lines. The featured story keeps its two columns inside the card from 1024: the explanation, then relevance, record and actions. Sections show nine stories (the featured and eight), so the rows fill; more are under "Show N more". Tablets set stories two by two; phones one under another. Headlines: 24px regular in every card at every width (`.type-headline`); the featured story is the strongest match and is set apart by its span, not its type.
  - *Bill pages:* the record sheet, section index and Part E take the whole grid; from 1024 the headline runs across the whole grid on a row of its own, balanced and never truncated, so most set in two to four lines at 60/64; from 2080 it ends at column 10 and from 2800 at column 8, about 45–56 characters a line. Under it, the deck keeps its reading width in columns 1–8, and the facts of the record (status, effective date, official caption, source) sit beside it at 9–12 under a 1px ink rule. The identifier line, headline, deck and section index share the left edge; from 1920 each of the four questions turns asymmetric, with the heading in columns 1–3 (kept in view while its answer is read), the answer in 4–8 and the help margin in 9–12.
  - *Directory:* master–detail, controls and index 5 / preview 7 columns at every desktop width.
  - *Legislature:* figures fill their column (no 768px cap); from 1920 the House and Senate sit side by side.
  - *Sources and About:* contents in columns 1–3, sections from column 5; from 1920 Sources flows in newspaper columns each one reading width wide (2 × 4 columns, then 3 × 3 from 2080 starting at column 4, then 4 × 2 from 2800); About sets its sections side by side from 1024, as many across as a reading width allows.
- **Reading width.** Body copy is held to `--measure` (a span, see Grid) inside whatever column it sits in, and a section's heading rule stops where its text does; tables, indexes, registers, figures and navigation may use the full grid.
- **Help Mode margin.** With Help Mode on, the margin column (9–12) holds the slips. With it off, wide material takes those columns instead of leaving them empty; the four questions keep their reading columns, so their text never reflows when Help Mode is switched.
- **Restraint.** Generous negative space, but no extra containers, padding, dividers or decoration to fill width; no accidental empty columns; no arbitrary max-widths on components.
- **Enforced** by `e2e/wide-layout.spec.ts`: at 1280, 1440, 1920, 2560 and 3440px every page has the expected margin, the header, content and footer share one edge, nothing overflows, and something painted reaches the right edge of the grid. It also checks the parallel and asymmetric compositions and that phones are unchanged. At 1024–3440 it checks that For you's areas, columns and stories, and every reading-width paragraph, title and lede, start and end on a line of the one 12-column grid, and that body text runs 45–78 characters a line.

## Bill section index (sticky)

`DossierNav`: A02 segmented tabs A–E, sticky directly under the header at every width and in both scroll directions (it is a direct child of the bill `<article>`). The tab for the section being read carries `aria-current="location"` and a 2px ink underline (no fill); a click sets it at once. Plain anchors: they work without JavaScript and from the keyboard, and `scroll-padding-top` (header + 76px) lands every heading below both bars. On phones the row scrolls sideways and the active tab is scrolled into view within the row only, smoothly unless reduced motion is preferred. Tested by `e2e/section-index.spec.ts` at 320–2560px.

## Rule: no single-word last lines (permanent)

No multiline text block may end with one word alone on its last line: headlines, section headings, body copy, legislative captions, descriptions, navigation labels, buttons, tooltips and Help Mode notes alike.

- **CSS first.** `globals.css` balances short display text (`h1`–`h6`, `legend`, `caption`, `figcaption`, `summary`, `button`, `label`, `th`, navigation links, tooltips, catalog labels) with `text-wrap: balance`, and wraps running text (`p`, `li`, `dd`, `dt`, `td`, `blockquote`, `address`) with `text-wrap: pretty`. Never set `text-wrap: wrap`.
- **Where CSS can't guarantee it** (browsers without `pretty`, monospace captions, official action text), `keepLastWordsTogether()` in `lib/typography.ts` binds the last two words with a no-break space. It changes no characters a reader sees and skips strings under four words or tails over 30 characters.
- **Never** fix an orphan by rewriting UX copy, truncating legislative information or shrinking type. Use measure, balanced wrapping and the helper. A02's scale contrast stays.
- **Enforced** by `src/lib/wrapping.test.ts` (the global rules exist) and `e2e/wrapping.spec.ts`, which lays out every page template at 390, 768, 1440 and 1920px and fails when any block's last line holds a single word. Run it on every visual change.

## Figma → production component map (Figma file V4wcL2bzXqhitRq1bHBD1g)

| Figma | Production | Treatment |
|---|---|---|
| A02 Header + Folder tabs | `layout.tsx` header, `FolderTabs`, `FolderBar`, `FreshnessChip` | See "A02 at a glance" |
| Help Mode status (72:8850) | `.help-strip` | Manila-soft, manila-deep bottom hairline, 16px text |
| Help toggle (68:2304) | `HelpToggle` | 44px, 12/6 padding, 20px "?" mark with a 1.5px border, 16px medium, capital ON/OFF tag (manila when on) |
| Help note (68:2350) | `HelpNote`, `HelpPanel`, `Term` | As above, without the side rule |
| Search field (17:2375) | `.control.control-search` | 48px, 2px ink border, card |
| Select (17:2388) | `.filing-label` + `select.control` | 16px medium label, 6px gap, 1px ink box on card, 16px value |
| Button (17:2366/2370) | `.button`, `.button-secondary` | 40px+ (44px touch), 20px padding, 16px medium, square corners |
| Stamp (17:2323…) | `StatusStamp` | 1px rule in the status tone, a glyph (check enacted, cross stopped, ring otherwise), Inter Medium 14px (16 large) |
| Bill row (72:8874) | `DirectoryEntry` | Identifier, session and stamp on one line; caption in Source Serif 4 16px; 14px date; 14px padding, 6px gaps |
| Footer (72:8930) | `layout.tsx` footer | 1px ink rule, 20/28 padding, 16px text in ink-soft |
| Colors (admin/*) | `:root` | paper #f6f2e9, card #fcfaf5, ink #1b1a17, ink-soft #4e4840, manila #e4ce98, manila-soft #f0e3bf, kraft #5e4a2e, rule #c9bfa9, rule-strong #8c8270, green #2f5c40, red #9a2f22 |

Typefaces, sizes and weights follow Figma exactly (see Type).

## Voice for relevance (December 2026)

UI copy describes legislation as relevant to people, not as something that happens to them. Use "Bills relevant to you", "Who it’s relevant to" and "What this means for you"; avoid "could affect you", "threat", "impact on you" and other wording that presumes a bill is good or bad. Benefits, costs and trade-offs come only from the reviewed summary, in its words, with its citations; labels and headings never add a positive or negative judgment of their own.

## Grid anatomy and baseline (December 2026)

One grid, stated once in `globals.css`, in the anatomy most grid guides describe (columns of equal width, uniform gutters, outer margins, a baseline; for example UX Design Institute, *How to use grids in web design*, read December 2026):

- **Columns and gutters.** 4 / 8 / 12 columns (phones, tablets, from 1024), equal widths, one gutter token (`--grid-gap`: 16 / 24 / 32 / 40px, 48 from 2560). Everything spans whole columns: `--col` and `--span-2` … `--span-8`. Reading widths (`--measure*`) are spans too.
- **Margins.** `--page-inline` and `--page-max` (see *Rule: wide editorial layout*).
- **Asymmetry, by hierarchy.** The page's main compositions are asymmetric by design: sidebar 4 / reading area 8 at every desktop width, and within the reading area a featured story across both columns of stories over the rest, two by two. Importance is given by span and size, never by a box.
- **Baseline.** A 4px baseline (`--baseline`). Each size's line height is a multiple of it: display 64px (`4rem`; 44px, `2.75rem`, on phones), heading 32px (`2rem`), body 24px (1.5 × 16). Space between lines of a group is `--space-line` (8px) and between rows `--space-row` (16px), so text in neighbouring columns stays on a shared rhythm.
- **No arbitrary widths.** A component has no width of its own: a max-width is a span or a reading width. `e2e/wide-layout.spec.ts` checks that columns, stories and reading-width text start and end on grid lines.

### Negative space (December 2026)

From 1024 up, one scale of whole baseline units, each step further apart than the last, so space alone says what belongs together (phones keep their spacing):

| Step | Space | Token |
| --- | --- | --- |
| Lines within one section of a card (the record's lines, a group list) | 8px | `--space-line` |
| A headline to its text | 12px | `--space-headline` |
| A section's heading to its story cards | 24px | `--space-heading` |
| Card to card, across and down: the grid's gutter | 32px (40px from 1920, 48px from 2560) | `--e-gap` = `--grid-gap` |
| Section to section, and the For you module to what follows | 72px (96px from 1920) | `--space-group` |

- The featured story is one unit over its span: its headline across the span, its text in reading-width columns under it (1600–1919: one column of 4, leaving the fifth as deliberate space).
- On desktop, Details keeps a 24px target, so it sits beside Read bill instead of floating below. Phones keep the 44px target.
- The sidebar's heading and the reading area's first section heading start on the same line and share a baseline; on the front page no rule opens them.
- `e2e/wide-layout.spec.ts` checks the order of the scale, that each step is a whole baseline unit and that the gutter is the same across and down, at 1440–3440.

### Story cards (December 2026)

From 1024 up, every story in the reading area (featured, the rest two by two, "New bills for you", "Since your last visit") and every "By topic" theme is set on a card: the grid made visible, not a container added to it. Phones and tablets keep the open list.

- **Surface:** `--card` (white, `--surface`) on the paper `#FAFAF8`: a shade lighter, like a sheet laid on the page. No borders, shadows, gradients or accent bars; 16px corners (`--radius-lg`).
- **On the grid:** a card is exactly the width of its columns, so its edges are column lines and the channels of paper between cards are the gutter, the same across and down. Cards in a row share a height, with their facts and actions on one line at the foot.
- **Padding:** the same on every card at every width (24px), so text starts the same distance inside every column line. The featured card's text columns are a gutter plus both paddings apart, so they line up with the text of the cards under it.
- **Anatomy:** five sections, 16px apart (`--card-section`); lines within a section 8px, a headline 12px over its text.
  1. **Headline**: 24/32px, semibold (600), ink, the same in every card (`.type-headline`); cobalt and underlined on hover and focus.
  2. **Summary**: the plain-language explanation at 16px, on the featured card only. A standard card's headline already says what the bill would do; its page has the rest.
  3. **Relevance**: what it means for you (when the reader chose something), or who it is relevant to, one group a line with wrapped lines indented under their first, never run together with semicolons, then "And N more". Set on a light cobalt tint (`--card-tint`, 7% cobalt in white, 12/16px padding, 10px corners): the one tonal change inside the card, for the part about the reader.
  4. **Legislative record**: at 16px in secondary ink, the bill's number (ink) and standing, all light (300), then each date on its own line (the latest official action, left out while filing is the only one; when it would take effect or go to voters, if passed). The official record on Texas Legislature Online is under More details. Phones keep the record on one line run together with dots.
  5. **Actions**: **Read bill** (the bill's page), a solid cobalt pill 40px tall, the only filled thing on the card; then **More details**, a text button in ink with its chevron (every group and what it would mean, and the official title). Opened, its contents run the card's measure under both. The bill's number is a fact, not a link; the headline is the only other link to the bill's page. Phones keep Read bill as a cobalt text link, with 44px targets.
- **Formats:** featured (across both columns: the headline across the card; the summary in the first column, relevance, record and actions in the second, the columns lining up with the text of the two cards under it; from 2880 relevance and record side by side in the second) and standard (one column: headline, relevance, then the record and actions at the foot, level across the row; from 2880 the relevance beside the record and actions within its 4 columns). They differ in span and internal sectioning, never in type, surface, padding or the actions.
- `e2e/wide-layout.spec.ts` checks every card's edges against the column lines, the shared padding, the surface and that there are no borders or shadows, at 1024–3440. `e2e/actions.spec.ts` checks the actions, the tint and the phone fallback.

### Links (December 2026)

- **In running text** (`.link`): cobalt and underlined, for discoverability.
- **As the item in a list of bills** (`.toc-link`): "By topic", the calendar's bills, laws taking effect, bills awaiting analysis and possibly related bills read like a newspaper's table of contents. Primary ink at rest; cobalt and underlined on hover and keyboard focus. Where there is no hover (touch screens), a faint cobalt underline stays so they still read as links. Headlines in a list are 12px apart (`.toc`), so each is its own target. Category headings are medium over the regular-weight links, and bill counts stay in secondary ink.
- **Story headlines** (`.story__link`) are ink, and cobalt and underlined on hover and focus.
- No buttons, arrows, icons or borders on individual links.

### Development grid overlay

In development only (`components/dev/grid-overlay.tsx`, rendered when `NODE_ENV` is `development`, never in a production build): press **Alt+G**, or add `?grid` to the address, to draw the page's columns (4 / 8 / 12, with the page's margins and gutters) and the 4px baseline over the page. The choice lasts for the browser tab (`sessionStorage`, `texcivic.dev.grid`). The overlay ignores the pointer and is hidden from assistive technology.

## Headlines: "This bill would…" (December 2026)

A story's headline is the reviewed summary's first sentence, made to stand alone (`headlineOf` in `lib/impact/edition.ts`): "This bill would…", "This proposed amendment would…" or "This resolution would…", never "A bill would…". For an enacted bill whose sentence is a simple "would" clause, the headline reads as law in the present tense: "This law requires…", "This law establishes…". When the sentence can't be turned safely (two verbs, "would also", an adverb), it keeps "This bill would…" rather than risk a wrong reading. Neutral and concise: no added judgment, no exclamation, no "could affect you".

### Keywords in the bill headline (December 2026)

On a bill's own page, the headline (`h1.bill-header__headline`) sets **at most two words** in cobalt: the words that say what the bill is about, so a reader scanning the page catches its subject. It is the second approved exception to cobalt being for the interface only (the owner's choice, December 9, 2026).

- **Which words.** A specific noun or verb that names the bill's main subject or impact ("Medicaid", "minimum wage", "rent control", "repeal"), never a generic word ("bill", "would", "Texas", "change", "rules", "law", "new", "state", "program", agency words and the like; `GENERIC_WORDS` in `lib/headline-keywords.ts`). Fewer than two, or none, when nothing specific fits: a headline that only cites a statute or says "a proposed change to the Texas Constitution" has none. Stay neutral: a word is picked because it names the subject, never because it is emotive.
- **Reviewed, not inferred.** The words are a reviewed list in the repository (`lib/headline-keywords.json`): for each bill, the headline they were chosen against and the words. If a new summary changes the headline, nothing is marked until the entry is reviewed again. `node scripts/headline-keywords.mjs export <file>` writes every current headline and `check` lists bills with no entry or a changed headline; both read the database read-only, as the public role. Each word is marked at its first whole-word occurrence (case-sensitive), so pick words whose first occurrence is the one meant.
- **Colour only.** The words keep the headline's face, size, weight, tracking and wrapping (`text-wrap: balance` and the no-break space before the last word work as before). `.bill-header__keyword` is a plain `span`: no underline, no pointer, no change on hover, never inside a link, so it can't be mistaken for one. Cobalt is 7.4:1 on paper.
- **Nowhere else.** Not in cards, previews, lists, the deck, metadata or any other heading: those headlines are links that turn cobalt on hover, so cobalt words there would look clickable.

`src/lib/headline-keywords.test.ts` checks the list (at most two words, none generic, each a whole word of its headline) and that only the bill page's `h1` uses the treatment; `e2e/headline-keywords.spec.ts` checks the rendered page at 390, 1440 and 2560px: at most two marked words, cobalt, no underline or pointer, the headline's type, 4.5:1 or better on the paper, unchanged on hover, and no marked words on any other page.

## Calendar (December 2026)

The fourth core tab (`/calendar`, `app/calendar/page.tsx`, `components/calendar/calendar-view.tsx`, rules in `lib/calendar.ts`, read by `lib/calendar-server.ts`). It uses `.split`: the views and "Only bills relevant to you" in the sidebar, with the legend and sources under them (after the dates on phones); the dates in the reading area, each in a date gutter of 2 columns (1 from 1920) with what happens beside it.

- **Views.** Upcoming (the default), By month (`?view=month&month=2027-03`: a month table from 768px, with previous and next month links, then every date in the month as a list; phones get the list only) and Past (`?view=past`, newest first).
- **What it lists.** Session dates from the Legislature's session record; deadlines counted from them by law (day 60, the filing deadline, Texas Constitution art. III, sec. 5 and the House and Senate rules; day 140, art. III, sec. 24; the Governor's veto deadline 20 days after the session ends, art. IV, sec. 14; the 91st day after it ends, art. III, sec. 39); committee hearings and formal meetings listed in bills' official histories (dated the meeting day, the committee named when the bill was referred to exactly one in that chamber); enacted bills' effective dates ("Effective on …"); and dates stated in proposals' text, as their reviewed summaries record them. A proposal's date that has passed, or falls before its session meets, is left out: it can't apply.
- **How certain.** Every date says so in words, so the difference never rests on colour: *Official record*, *Set by law* (counted from a recorded start or end), *Expected* (counted from the day the session is due to end) and *If passed*.
- **Events (December 8, 2026).** Each event is a small round dot (8px) in its type's colour beside a one-line title in near-black ink, cut with an ellipsis; no tinted background, coloured edge or box. The type's name is printed beside the dot in the agenda, the key and the details, and read out with each event in the month, so colour is never the only cue. Tentative, conditional, cancelled and rescheduled dates say so in a word on the line under the title (a cancelled title is also struck through); nothing is marked by a dashed or dotted edge. Pointing at an event (after 300ms) or focusing it shows its full date, labels, title, time and place in a small card that sits over the page; Escape hides it until the pointer moves. Selecting it opens the details dialog, as before. A day in the month lists up to three events one under another; past that it shows two and "+N more", which opens the rest of that day in place and moves focus to the first one it showed. The key uses the same dots: a shown type has a filled dot, a hidden one an empty ring and a struck-through name. The next date is set the same way, without a box.
- **Personalization.** Optional and off by default. "Only bills relevant to you" uses what the reader chose on For you, matched in the browser against the same published data; dates that apply to everyone stay. Nothing is sent.
- **Source audit (December 2026).** The synced records hold sessions, bill histories and committee referrals; Texas Legislature Online also publishes upcoming committee meeting notices (RSS), which are not synced. Until they are, the calendar lists only meetings already in a bill's history, and says so. `src/lib/calendar.test.ts` checks the counted deadlines against the 89th Legislature's (March 14, June 22 and September 1, 2025); `e2e/calendar.spec.ts` covers the views, the legend and the narrowing.

## Filing cabinet (December 2026)

The archival filing cabinet (Archival Machine v1.0.0, Concept 01 of the loading study) is drawn in the front page's introduction, between the date and the headline (`components/edition/filing-cabinet.tsx`, `filing-cabinet.css`, rules in `lib/filing-cabinet.ts`; its size and place in `.front-intro` in `globals.css`). From Dec 8 it was a full-screen entry loader on every full page load; on Dec 9, 2026 the owner chose to replace that loader with this cabinet in the introduction. No page is covered any more, and the `ct_skip_intro` opt-out cookie is gone.

- **A 5 s take on loop** (the owner's choices: 5 s on Dec 8, on loop on Dec 9, 2026). The mechanism and the camera share one 5 s clock and repeat without end: the camera goes isometric, to the top view and back, and the cabinet files both folders. Each lap ends as it starts, isometric with every drawer shut and the marker at B; the folders end in other drawers than they start in, inside them and out of sight, so the next lap follows without a jump. The animation is CSS only, so it plays in the server's HTML with no script. It moves for longer than 5 s, so the introduction's pause button holds it, with the headline (WCAG 2.2.2).
- **The cabinet alone** (the owner's choice, Dec 9, 2026). No text, no status lines and no "Active drawer" caption, and the package's track and drawer readout under it are removed.
- **Size and place.** `zoom: var(--tca-scale)` keeps it sharp and in its real room. The stage is trimmed with negative margins to what the drawing and the camera reach, so the cube, not its empty stage, sits on the rhythm. On phones it is centred and as wide as the column allows (`overflow-x: clip` on its figure cuts only the stage's empty sides); from tablets its cube's left edge is on the column's. See the front page bullet above for the scales.
- **Accessibility.** It is decoration: `aria-hidden`, with no role and nothing that takes focus; the headline is what is read.
- **Reduced motion.** It is drawn at rest, as the take ends, and nothing in it moves.
- **Adapted to the system.** The drawer labels are empty card holders, not 6 px letters. The cabinet is graphite steel and the folders are the light blue of the folder tabs. Cobalt marks only what is active: the rail marker. The glass edges are ink, and the package's blurred floor shadow is left out.

## Information density (December 2026)

On December 9, 2026 the owner asked for an application-wide density pass, mobile first: less to process at once, the same depth. Every heading, paragraph, label, metadata field and instruction on every page was checked against one question: does the reader need it before deciding what to do next? What they need stays in view: concise summaries, personal relevance, legislative status, primary actions, and every legal qualification ("not law", "if passed", "not legal advice", "our reading"). Supporting explanations, legislative history, technical detail and secondary lists move one deliberate step away. Nothing was deleted except sentences that repeated what the page already showed.

**The pattern (`More`, `components/more.tsx`, `.more` in `globals.css`).** One pattern for every disclosure added in this pass, so readers learn it once.

- A native `<details class="disclosure more">`. It works without script, find-in-page opens it, and a link to anything inside opens it (`OpenOnHash`; a link to a section heading also opens that section's "Read more").
- Closed, the toggle is a quiet underlined text button with the chevron, at 16px, sitting where the visible text ends. It says what it reveals: "Read more", "Show 16 more", "Show 7 more groups", "Official caption", "If the bill moves forward (5 steps)".
- Open, the rest follows in place and the toggle moves to its end and says "Show less" (or "Show fewer groups", "Hide the official caption"), so expanding reads as a continuation and nothing jumps over a control. Browsers that can't lay out `<details>` as flex keep the toggle above the text, which still works.
- Never nested, no accordions of accordions, no new navigation. Lists split at three items (`FIRST` in `summary-view.tsx`).

**Dividers.** At most five quiet dividers a page (horizontal rules at least 40% of the main column's width, outside tables, figures and controls). Section heads are 1px hairlines; record parts, figures and the Legislature's limits have none; transparency's fourteen sections are opened by space alone. `e2e/density.spec.ts` counts them at 390 and 1440px. The front page's introduction and For you are owned by their own specs and are not counted.

**What moved, page by page.**

| Page | In view | One step away |
| --- | --- | --- |
| Bill (`/bills/[session]/[id]`) | Headline, deck, personal relevance, standing and latest action, effective date with "only if it becomes law", the link to Texas Legislature Online; the first three main changes and three affected groups; what you can do now | The official caption and short title ("Official caption"); the other main changes; the other affected groups; fields of work it names; later participation steps ("If the bill moves forward (n steps)"). The record's intro sentence was cut (its parts name themselves), and the no-summary note is one paragraph |
| All bills (`/bills`) | Title, one-line lead, coverage and last check, search, results | Unchanged disclosures (Filter and sort, Find bills by who they're relevant to). The lead no longer repeats what the search box says |
| Front page (`/`, below For you) | The featured story and four more | The other four stories ("Show 4 more bills"); the By topic lists ("Show n topics") |
| Legislature (`/legislature`) | Lead, one line of record facts (Legislature, last check, Open States as the source of party), counts, seat figures | Member lists (as before). The boxed "Not included" notice became one plain sentence; the record facts merged into the header note |
| Calendar (`/calendar`) | Lead (one sentence), next date, filters, month, agenda, certainty key | Where the dates come from (after one sentence that every date links its source) |
| Sources and transparency (`/transparency`) | Each section's first paragraph or first items, including every limit (summaries can be wrong; mistakes are possible; not legal advice) | The rest of each section ("Read more"); on phones and tablets, the contents ("On this page (14 sections)") |
| Bills not yet analyzed | Counts by reason, what an analyzed bill has (with why), what is summarized | The per-interest tables ("Show the count for each interest"); the lead is two sentences |
| About, not found | Unchanged copy; About's section heads are hairlines | — |

**Fixed in passing.** `.keep-together` now resets `text-indent`: as an inline block it inherited the story list's −1rem hanging indent, which pulled the last two words of a group back over the words before them.


## Phones: less scrolling (December 2026)

On December 9, 2026 the owner asked for an application-wide mobile pass: a phone should show what the reader's current step needs and keep the rest one deliberate tap away, rather than stack a desktop page. It builds on the information density pass above (the same `More` pattern, the same rule that nothing substantive is deleted) and on the counted "View 12 relevant bills" action, which stays fixed to the bottom of phone and tablet screens (see the front page bullet). It applies below 1024px, the desktop layout's breakpoint (`NARROW` in `components/sheet.tsx`); from 1024px every page is laid out as before. Type sizes and spacing are unchanged: the gains come from what is shown at once.

**Patterns.**

- **Bottom sheet** (`SheetDisclosure`, `components/sheet.tsx`, `.sheet` in `globals.css`). A group of controls is one row on the page that says what is set ("Filter and sort (2 active)", "Show every type · Change", "On this page (14 sections) · Contents"). It opens the controls in a sheet across the bottom of the screen: a modal `<dialog>` with a sticky head (its title and "Done", or "Close" where the controls have their own Apply), square like the record's other boxes, up to 85% of the screen (`dvh`) and clear of the home indicator (`env(safe-area-inset-bottom)`). Focus moves into it and back to the row when it closes; Escape, a tap on the dimmed page, Done/Close and following a link in it to a place on the page close it; the page behind it doesn't scroll (`html:has(dialog.sheet[open])`). Opening controls therefore never pushes results down, and closing shows them where they were. From 1024px the same controls are a disclosure (`wide="details"`) or in the open (`wide="plain"`). With script, before it runs, phones already show the row in place of the controls, so nothing moves on hydration (`@media (scripting: enabled)`); without script the controls stay in the page.
- **One at a time** (`ChamberSwitch`, `components/chamber-switch.tsx`). Two parallel bodies of the same kind (the House and the Senate) are a two-tab switch in the seat figure's segmented style, 44px tall: ARIA tabs with arrow keys, Home and End; a link to `#house` or `#senate` shows that one. From 1024px both are on the page (side by side on the widest screens), and without script one after the other.
- **First part, then the rest in place.** A long list starts with its first part and one button for the rest ("Show 21 later dates"), which shows the rest where it was hidden and moves focus to the first of it.
- **The step alone.** A page in the middle of a task shows that task: the front page's stage 2 is the five categories (and the fixed action) only; the shared edition, laws taking effect and "Find a bill" stay under the introduction and stage 3.
- **Compact previews.** A story card on the front page names the first group it is relevant to and how many more ("And 8 more"); every group, with what the bill would mean for it, is under More details, as before.

**Page by page.**

| Page | Phones and tablets now | Unchanged, after the audit |
| --- | --- | --- |
| Front page `/` (stage 1) | Story cards name one group and how many more | The introduction's first screen; "Show 4 more bills"; By topic; Dates ahead |
| `/#your-edition` stage 2 | The categories and the fixed action alone | Categories, circumstances and refinements (owned by `edition.spec.ts`) |
| `/#your-edition` stage 3 | — (the CTA branch already shows the bills alone, with "Change what you chose") | Previews, Show more, the foot |
| All bills `/bills` | "Filter and sort" opens in a sheet; with a filter in use it no longer opens in the page (its count is on the row, its chips over the results) | Search box; "Find bills by who they're relevant to"; result cards; pagination |
| Bill pages | — | Already one step away: the sticky section index, the record's closed parts, `More` for secondary lists. The header's effective date and "When it would take effect" are not duplicates (the latter lists every date with its section) |
| Legislature | House or Senate, one at a time | Seat figures, member lists, the page's limits |
| Calendar | What is shown is one row opening the filters in a sheet; the agenda lists three months, then "Show n later dates"; the upcoming view leaves out "After that", which repeated the agenda's first dates | Next date, month links, the certainty key and sources at the end |
| Sources and transparency | "On this page" stays under the masthead and opens the contents in a sheet; choosing a section closes it and goes there | Each section's first paragraph and every limit stay in view (density pass) |
| Bills not yet analyzed | — | Already three screens: counts by reason first, the per-interest tables one step away (density pass) |
| About | — | Already two screens |

**Scroll height** (document height in px, production build against the production database, read-only, Dec 9, 2026; before is the CTA branch these changes sit on):

| Page and state | 390×844 before | after | change | 390×664 before | after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Front page, stage 1 (`/`) | 5,009 | 4,769 | -5% | 4,829 | 4,589 |
| Stage 2, nothing chosen | 5,009 | 1,389 | -72% | 4,829 | 1,209 |
| Stage 2, a category open | 5,082 | 1,398 | -72% | 5,082 | 1,398 |
| Stage 2, a circumstance ticked | 5,158 | 1,474 | -71% | 5,158 | 1,474 |
| Stage 3, the bills | 6,206 | 5,966 | -4% | 6,206 | 5,966 |
| All bills | 3,000 | 3,000 | 0 | 3,000 | 3,000 |
| All bills, a search | 3,560 | 3,560 | 0 | 3,560 | 3,560 |
| All bills, two filters | 4,296 | 3,824 | -11% | 4,296 | 3,824 |
| Bill, no summary (89R HB 2) | 3,836 | 3,836 | 0 | 3,836 | 3,836 |
| Bill, summarized (90R HB 1017) | 5,424 | 5,424 | 0 | 5,424 | 5,424 |
| Legislature | 3,397 | 2,587 | -24% | 3,397 | 2,587 |
| Calendar | 6,015 | 2,821 | -53% | 6,015 | 2,821 |
| About | 1,852 | 1,852 | 0 | 1,852 | 1,852 |
| Sources and transparency | 5,699 | 5,702 | +3 px | 5,699 | 5,702 |
| Bills not yet analyzed | 2,741 | 2,741 | 0 | 2,741 | 2,741 |

Transparency is as long as before: its gain is reach, not length (any section is one tap away from anywhere on the page). Bill pages were already folded by the density pass; nothing further came out of them without hiding what a reader needs before deciding.

**Tests.** `e2e/mobile-scroll.spec.ts` covers the sheets (opening, focus in and back, Escape, the dimmed page, Close and Done, the page held still, the sheet's height and place, axe, the controls still submitting and acting, the desktop disclosure, the transparency row staying under the masthead and going to a section), the Legislature's tabs (keyboard, 44px, the hash, desktop both chambers, axe), the agenda's three months and "Show n later dates" with focus, the duplicate "After that" hidden, stage 2's height at 390×844, 390×664 and 768×1024, and the compact story cards. `directory.spec.ts`, `fidelity.spec.ts` and `graphics.spec.ts` were updated for the sheet and the tabs. Playwright cannot turn the `scripting` media feature off, so the no-script fallbacks are checked by reading, not by a test. Not tested on a real iPhone or in the iOS Simulator (no Xcode on the machine the pass was made on).

## Phones: fewer, plainer details (December 11, 2026)

The owner asked to take out the details that read as generated (small captions beside large type, chips) and to standardize type further, on phones only. Under 768px (`globals.css`, "Phones: fewer, plainer details"); tablets and wider are unchanged.

- **Secondary lines beside larger type are left out** (`.caption-aside`): the line under a section heading that restates it or tells the reader what to do ("Analyzed bills relevant to the most people.", "A bill’s date applies only if it passes.", "Filed in the last 14 days.", "Open a category and tick what applies.", "Select a seat to see the member."), All bills' "Showing 1–10 of … · newest filings first" (the heading counts the bills and the pager gives the page), "· as of" after a bill's standing (the record line and the latest action carry the date), "House bill" in a bill's identifier line ("HB 1381 · 90th Legislature, Regular Session") and the visible "(current stage)" in the stage list (the current stage is in medium weight, and screen readers hear it). Mark a new line of this kind with `.caption-aside`; never hide reading text, labels or anything a control depends on.
- **No chips.** A category's count is plain cobalt text, "1 chosen", with no fill or dot. "Preview" beside the 90th Legislature in the session switch is plain text after a middle dot, with no box.
- **All bills:** the session moves from the small tag beside the number into the record line, "Filed Dec 10, 2026 · 90R".
- **One label style:** every 16px label over a list or a field ("Relevant to", "Search by bill number or words", "Filter and sort") and every bill title in a list is in the heading ink; reading text keeps the body grey and the record the muted grey. Sizes and weights are as everywhere else.
- **Lists of people and groups** start every line on the same edge (no hanging indent).

`e2e/phone-plain.spec.ts` checks these at 390px, and that at 1440px the secondary lines and the session tag are still there.
