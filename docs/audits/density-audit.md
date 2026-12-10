# Information density audit (December 9, 2026)

An application-wide pass, mobile first: each page keeps the essentials in view and puts supporting material one deliberate step away with one pattern, `More` (`web/src/components/more.tsx`). The rules and the page-by-page decisions are in [design-system.md, "Information density"](../design-system.md#information-density-december-2026); `web/e2e/density.spec.ts` keeps them.

## Screenshots

Full-page captures of the production build against the production database (read-only), reduced motion, every disclosure in its default state. Before is `main` at b42b78e.

| Page | 390px | 1440px |
|---|---|---|
| Front page (below For you) | [before](screenshots/density/before/home-390.jpg) · [after](screenshots/density/after/home-390.jpg) | [before](screenshots/density/before/home-1440.jpg) · [after](screenshots/density/after/home-1440.jpg) |
| All bills | [before](screenshots/density/before/bills-390.jpg) · [after](screenshots/density/after/bills-390.jpg) | [before](screenshots/density/before/bills-1440.jpg) · [after](screenshots/density/after/bills-1440.jpg) |
| Bill with a summary (90R SB 237) | [before](screenshots/density/before/bill-summary-390.jpg) · [after](screenshots/density/after/bill-summary-390.jpg) | [before](screenshots/density/before/bill-summary-1440.jpg) · [after](screenshots/density/after/bill-summary-1440.jpg) |
| Bill without a summary (89R HB 2) | [before](screenshots/density/before/bill-record-390.jpg) · [after](screenshots/density/after/bill-record-390.jpg) | [before](screenshots/density/before/bill-record-1440.jpg) · [after](screenshots/density/after/bill-record-1440.jpg) |
| Legislature | [before](screenshots/density/before/legislature-390.jpg) · [after](screenshots/density/after/legislature-390.jpg) | [before](screenshots/density/before/legislature-1440.jpg) · [after](screenshots/density/after/legislature-1440.jpg) |
| Calendar | [before](screenshots/density/before/calendar-390.jpg) · [after](screenshots/density/after/calendar-390.jpg) | [before](screenshots/density/before/calendar-1440.jpg) · [after](screenshots/density/after/calendar-1440.jpg) |
| Sources and transparency | [before](screenshots/density/before/transparency-390.jpg) · [after](screenshots/density/after/transparency-390.jpg) | [before](screenshots/density/before/transparency-1440.jpg) · [after](screenshots/density/after/transparency-1440.jpg) |
| About | [before](screenshots/density/before/about-390.jpg) · [after](screenshots/density/after/about-390.jpg) | [before](screenshots/density/before/about-1440.jpg) · [after](screenshots/density/after/about-1440.jpg) |
| Bills not yet analyzed | [before](screenshots/density/before/awaiting-390.jpg) · [after](screenshots/density/after/awaiting-390.jpg) | [before](screenshots/density/before/awaiting-1440.jpg) · [after](screenshots/density/after/awaiting-1440.jpg) |
| Not found | [before](screenshots/density/before/not-found-390.jpg) · [after](screenshots/density/after/not-found-390.jpg) | [before](screenshots/density/before/not-found-1440.jpg) · [after](screenshots/density/after/not-found-1440.jpg) |

## Measurements

Visible text is the characters of text in `main` a reader can see without opening anything (closed disclosures, hidden and screen-reader-only text excluded). The front page's introduction and For you are unchanged and included in its numbers.

| Page | Width | Page height (px) | Visible text (characters) |
|---|---|---|---|
| Front page (below For you) | 390 | 11,104 → 7,356 | 8,334 → 4,575 |
| Front page (below For you) | 1440 | 6,851 → 4,483 | 8,334 → 4,575 |
| All bills | 390 | 3,024 → 3,000 | 1,804 → 1,761 |
| All bills | 1440 | 2,941 → 2,917 | 2,170 → 2,127 |
| Bill with a summary (90R SB 237) | 390 | 8,256 → 5,474 | 7,101 → 3,602 |
| Bill with a summary (90R SB 237) | 1440 | 6,214 → 4,528 | 7,181 → 3,682 |
| Bill without a summary (89R HB 2) | 390 | 4,009 → 3,836 | 2,588 → 2,395 |
| Bill without a summary (89R HB 2) | 1440 | 3,451 → 3,350 | 2,684 → 2,491 |
| Legislature | 390 | 3,505 → 3,397 | 1,645 → 1,649 |
| Legislature | 1440 | 2,850 → 2,746 | 1,645 → 1,649 |
| Calendar | 390 | 6,601 → 6,015 | 4,742 → 3,875 |
| Calendar | 1440 | 4,366 → 4,342 | 4,949 → 4,082 |
| Sources and transparency | 390 | 13,183 → 5,699 | 15,861 → 4,854 |
| Sources and transparency | 1440 | 9,089 → 4,617 | 15,861 → 5,085 |
| About | 390 | 1,855 → 1,852 | 1,273 → 1,273 |
| About | 1440 | 1,256 → 1,256 | 1,273 → 1,273 |
| Bills not yet analyzed | 390 | 5,756 → 2,741 | 3,146 → 1,748 |
| Bills not yet analyzed | 1440 | 3,447 → 2,224 | 3,146 → 1,748 |
| Not found | 390 | 1,389 → 1,389 | 128 → 128 |
| Not found | 1440 | 1,256 → 1,256 | 128 → 128 |

Pages that barely change (About, Not found, All bills, the Legislature) were already short; their change is in rules and in merged or shortened lines. On phones, Sources and transparency shows more in its first screen than before (340 → 776 characters), because its fourteen contents links moved behind "On this page (14 sections)" and the first section now starts there.

## Dividers

Rules of at least 40% of the main column's width, outside tables, figures and controls, by `e2e/density.spec.ts` at 390 and 1440px:

| Page | Before (390 / 1440) | After (390 / 1440) |
|---|---|---|
| Bill pages | 9–10 / 9–10 | 2 / 2 |
| Legislature | 8 / 10 | 4 / 2 |
| Sources and transparency | 18 / 14 | 4 / 0 |
| Bills not yet analyzed | 5 / 5 | 5 / 5 (now 1px hairlines) |
| All bills | 4 / 5 | 4 / 5 |
| About | 3 / 3 | 3 / 3 (now 1px hairlines) |
| Calendar, Not found | 0 / 0 | 0 / 0 |

The front page's introduction and For you are owned by other work and not counted.
