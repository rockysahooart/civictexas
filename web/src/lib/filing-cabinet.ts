// The filing cabinet above the front page's headline (components/edition/filing-cabinet.tsx). Until Dec 9, 2026 it
// was a full-screen entry loader on every full page load; the owner chose to replace that with this cabinet in the
// introduction, playing its take on loop (the owner's choice, Dec 9, 2026). Constants here so the tests can check the
// CSS against them.
//  - It is part of the page, not a cover: nothing hides the page while it plays, and no cookie or opt-out exists.
//  - It loops, so it moves for longer than 5 s: the introduction's pause control holds it, with the headline
//    (WCAG 2.2.2).

/**
 * How long one lap of the take lasts: 5 s (the owner's length, Dec 8, 2026), repeated. The camera goes from isometric
 * to the top view and back, and the cabinet files both folders, ending at rest as it began. The timing lives in CSS
 * (filing-cabinet.css: --tca-cycle); the test checks the two agree.
 */
export const CABINET_TAKE_MS = 5000;
