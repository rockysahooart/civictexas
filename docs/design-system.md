# Design system: Administrative Modernism

The web app looks like a well-kept public records office: archive paper, manila folders, filing labels, typewritten documents and rubber-stamped statuses. The look is there to make records easy to scan and trust, not to decorate them. Readability, accessibility and accuracy come first.

Tokens live in [`web/src/app/globals.css`](../web/src/app/globals.css). Components use only the semantic tokens, through Tailwind utilities such as `bg-surface`, `text-ink` and `border-rule`. The product name and official-source links are set in one place: [`web/src/config/brand.ts`](../web/src/config/brand.ts).

## Color

| Foundation | Hex | Use |
| --- | --- | --- |
| Archive paper | `#F3F0E7` | Page background (`--paper`) |
| Manila | `#DCC79D` | Folder tabs, the current stage, selected filters (`--folder`) |
| Printing ink | `#25251F` | Text, strong rules, primary buttons, focus ring (13.5:1 on paper) |
| Administrative red | `#963F35` | Help Mode margin rule, stopped-status stamps. Links use the deeper `#7E3229` (7.8:1) |
| Institutional green | `#465747` | Enacted stamps (6.8:1) |
| Filing gray | `#A9A396` | Decorative rules only. At 2.2:1 it is never used for text or control borders |

Semantic tokens add `--surface` (records laid on the desk), `--surface-sunken`, `--ink-muted` (`#55534A`, 6.8:1), `--control-border` (`#7D776A`, 3.9:1, meets non-text contrast), notice, warning, error and success pairs (each 7:1 or better), stamp tones, Help Mode marginalia (`--help-bg`) and amendment markup colors. Ratios are noted next to each token.

Color never carries meaning alone: stamps have words, amendment markup is also underlined or struck through, and progress steps have ■/□ marks and screen-reader text.

## Type

| Role | Face | Class |
| --- | --- | --- |
| Interface and headings | Inter | `font-sans` (default) |
| Official document text | Courier Prime | `font-document` |
| Metadata: dates, numbers, filing labels | IBM Plex Mono | `font-meta`, `.meta`, `.filing-label` |

Fonts are self-hosted by `next/font` at build time; browsers never request Google Fonts. Each face has a system fallback. Body text is 16px with 1.55 line height. All sizes are in `rem`, so browser text zoom works; pages are tested at 200% text without horizontal scrolling.

## Components

All in `web/src/components/admin/` unless noted.

| Component | Purpose |
| --- | --- |
| `FilingLabel` | Uppercase mono label above titles ("Session 89R · House") |
| `FolderSection` | A section whose heading is a manila folder tab with a code (A, B, 01…) |
| `FolderTabs` | Primary navigation as folder tabs; marks the current section |
| `StatusStamp` | Rubber-stamp status; tone from the verified status only |
| `IndexRow` | One bill in a list: identifier, stamp, caption, latest action |
| `DossierNav` | Sticky in-page index of a bill's sections |
| `ActivityTimeline` | Official actions, worded exactly as the history records them |
| `VersionNav` | Switches bill text versions without losing your place |
| `LegislatorList`, `CommitteeVotes`, `RecordVoteList` | People and votes, with roles linked to definitions |
| `SourceCitation` | Official source link and when we last checked it |
| `SystemNotice` | Info, warning, error and success messages with the right live-region role |
| `components/help/*` | Help Mode: toggle, reference notes, inline terms, reading guides ([help-mode.md](help-mode.md)) |
| `components/explanations/ExplanationFrame` | Frame for future reviewed explanations; labeled, cited and visibly separate from official text |

Utility classes: `.link`, `.meta`, `.filing-label`, `.control` (44px form controls with 3:1 borders), `.button`, `.button-secondary`, `.ledger` (faint ruled-paper background, removed in forced-colors mode).

Corners are square (2px). There are no shadows, gradients or decorative icons.

## Layout and interaction

- Mobile first. Tested at 320, 360, 390, 430, 768, 1440 and 1920px wide.
- Every tap target is at least 44×44px.
- A sticky masthead keeps the brand and Help Mode toggle in reach. `scroll-padding-top` keeps in-page links clear of it.
- Focus is a 3px ink outline with a 2px offset on every interactive element.
- Motion is limited to a 160ms fade for help notes, and none at all with `prefers-reduced-motion`.
- Print hides help and navigation.

## Testing

`web/e2e/` holds Playwright tests that run against a built app:

- `responsive.spec.ts`: every page at every width with Help Mode on and off. Checks for no horizontal overflow, no console or hydration errors, and 44px targets.
- `accessibility.spec.ts`: axe-core (WCAG 2.2 A and AA rules) at 390 and 1440px, Help Mode on and off, with every disclosure opened. Also reduced motion and 200% text.
- `help-mode.spec.ts`, `directory.spec.ts`, `dossier.spec.ts`, `system-states.spec.ts`: behavior. See [system-states.md](system-states.md).

```bash
cd web && npm run build && npx next start -p 3400
```

```bash
cd web && npx playwright test
```

The tests use your installed Chrome (`channel: "chrome"`), so no browser download is needed. They never submit reports to production: the report tests run only when `E2E_WRITE_URL` points to an app on a local, disposable database. Outage tests run only when `E2E_UNAVAILABLE_URL` points to an app started with an unreachable database. The suite is not yet part of CI because it needs a running app and database.
