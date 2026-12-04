# Responsive audit

Dec. 2–3, 2026. Widths: 320, 360, 390, 430, 768, 1024, 1440, 1920 and 2560px. Routes: home, bill index, search
results, 89R HB 2 (largest record), an older version of HB 2, Members, Sources and transparency, About, an unknown page
and an unknown bill. Measured with a script in Chrome (horizontal overflow, elements off screen, target sizes, console
errors), with screenshots at 390 and 1440. Findings: [findings register](findings-register.md).

## Results

| Check | Before | After |
| --- | --- | --- |
| Pages with horizontal overflow (of 90) | 0 | 0 |
| Interactive targets under 24px (excluding the hidden skip link) | 54 | 0 |
| Targets under 44px, other than seat marks | Many: chips, citations, official links, tabs | 0 after the last pass (contents links on Sources were 36px from 640px up; fixed) |
| Console errors | Only the expected 404 on the unknown page | Same |
| Main nav at 320px and at 200% text | Truncated | Wraps (F-07) |
| Help Mode toggle at 320px | Wrapped | One line (F-28) |
| Section bar on phones | Last tab hidden, no cue | Edge fade (F-13) |
| Seat chart on phones | Sticky readout could hide the focused seat | Kept clear (F-03) |
| Official PDF | — | Frame from 640px; button at every width |
| Seat diagrams (F-30) | Edge seats and rings clipped at every width; baseline through the bottom row; Senate seats 2.3× House seats | Nothing clipped at 14 widths, 200% text; House and Senate seats equal (`e2e/graphics.spec.ts`) |

## Width notes

- **320–430**: single column; the section bar scrolls; seat targets are 31px (marks 24px) with the member table below the chart.
- **768 and up**: the official PDF is embedded in place; folder tabs fit on one line.
- **1920–2560**: no overflow and no stretched text lines in the sweep; layout is centred with wide margins.

## Screenshots

Before and after, at 390px and 1440px: [`screenshots/`](screenshots/). "Before" is the code before this audit's fixes
(commit 0def347) and "after" is this branch; both built locally and reading production data without writing.

## Not covered

Real devices (only Chrome device emulation), landscape phones, browser zoom on Safari and Firefox, foldables.
