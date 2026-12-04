# Accessibility audit (WCAG 2.2 AA)

Dec. 2–3, 2026. Findings are numbered in the [findings register](findings-register.md).

## What was tested, and how

| Method | Coverage | Result |
| --- | --- | --- |
| axe-core (`e2e/accessibility.spec.ts`) | 14 routes × 390px and 1440px × Help Mode off/on, every `<details>` opened, after animations settle | 0 violations |
| Keyboard (`e2e/keyboard.spec.ts`) | 60 Tab stops on 5 pages at 390px and 1440px: visible focus indicator and focus not obscured (2.4.7, 2.4.11); Escape closes term definitions | Pass after F-03 |
| Target size (scripted sweep) | 10 routes × 9 widths; 24px (2.5.8) and the 44px product standard | 0 under 24px; 44px exceptions listed below |
| Reflow and text (scripted) | 320px reflow; 200% text; WCAG text-spacing overrides | No horizontal overflow after F-07 |
| Forced colors (Chromium emulation) | Home, bill, record vote, Members | Selection visible after F-04 |
| Color-vision simulation | Protanopia, deuteranopia, tritanopia, achromatopsia on party and vote figures | Votes distinguishable by pattern; party by label (F-19) |
| Reduced motion | `prefers-reduced-motion: reduce` | No transitions or animations remain |
| Lighthouse accessibility | 4 pages | 100 |
| Token contrast | Every text and non-text token pairing in `globals.css` | Fixed F-01, F-02 |

## Assistive technology: **untested**

No screen reader, voice control or switch testing was done in this audit. Nothing below claims otherwise.

| Technology | Status |
| --- | --- |
| VoiceOver (macOS Safari) | Untested |
| VoiceOver (iOS Safari) | Untested |
| NVDA (Windows Firefox/Chrome) | Untested |
| JAWS (Windows Chrome) | Untested |
| TalkBack (Android Chrome) | Untested |
| Voice Control / Dragon | Untested |
| Switch access | Untested |
| Windows High Contrast on real hardware | Untested (emulated only) |

What the markup is designed to do, for testers to confirm: inserted and deleted bill text uses `<ins>`/`<del>` (some
screen readers announce them, many don't by default; the legend explains in text); seats are buttons named with member,
party and district; the record vote details render on first open and should be announced when expanded; Help Mode
notes are `display:none` when off, so they leave the accessibility tree; the embedded PDF has a `title`, and the link
above it works without the frame.

## Criteria with findings

| Criterion | Finding | Status |
| --- | --- | --- |
| 1.4.3 Contrast (minimum) | F-01 admin red on manila 4.2:1 | Fixed (4.6:1) |
| 1.4.11 Non-text contrast | F-02 filing gray 2.2:1 on component boundaries | Fixed (3.3:1) |
| 1.4.1 Use of color | F-04 forced colors; F-19 party colors in grayscale | Fixed; mitigated by labels |
| 1.4.4 / 1.4.10 Resize text, reflow | F-07 tab truncation at 200%; F-28 toggle wrap at 320px | Fixed |
| 2.4.11 Focus not obscured | F-03 seat readout | Fixed |
| 2.4.2 Page titled | F-14 error state; F-21 Members | Fixed |
| 2.5.8 Target size (minimum) | None below 24px | Pass |

Secondary ink on manila was 4.7:1 (passing, narrow margin); strengthened to 5.2:1 at the brief's request.

## 44px product standard: accepted exceptions

| Target | Size | Why accepted |
| --- | --- | --- |
| Seat marks in House and Senate charts | Target 31px at 390px (mark 24px); at least 24px at every width, same size in both chambers | Dense figure; every seat is also a row in the member table below, which meets 44px. Passes 2.5.8 (24px). |
| Inline links in running text | Line height | Exempt in WCAG 2.5.8; enlarging them would break the text |
| "Skip to content" | 1px until focused | Visually hidden until focus, then full size |

## Before release, a person must

Run the screen reader matrix above on the bill page (versions, text, PDF states, record votes), the bill index
(search and filters), Members (seat chart and table) and the report form. Record results in this file. Any P0 or P1
found blocks release.
