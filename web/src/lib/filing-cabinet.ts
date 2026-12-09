// The filing cabinet above the front page's headline (components/edition/filing-cabinet.tsx). Until Dec 9, 2026 it
// was a full-screen entry loader on every full page load; the owner chose to replace that with this cabinet in the
// introduction, playing its take once and stopping at rest. Constants here so the tests can check the CSS against them.
//  - It is part of the page, not a cover: nothing hides the page while it plays, and no cookie or opt-out exists.
//  - The take lasts 5 s, so it needs no control of its own (WCAG 2.2.2 covers motion lasting more than 5 s); the
//    introduction's pause control holds it anyway, with the headline.

/**
 * How long the take plays: 5 s, once (the owner's length, Dec 8, 2026). The camera goes from isometric to the top
 * view and back, and the cabinet files both folders, once each, ending at rest. The timing lives in CSS
 * (filing-cabinet.css: --tca-cycle); the test checks the two agree.
 */
export const CABINET_TAKE_MS = 5000;
