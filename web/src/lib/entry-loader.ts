// The entry loader (components/entry/entry-loader.tsx): the archival filing-cabinet animation, shown on every full
// page load (a first visit, a reload, a link opened in a new tab), the owner's choice (Dec 8, 2026). Pure functions and
// constants so they can be tested.
//  - The root layout renders it into the server's HTML, so it covers the page from the first paint.
//  - Client-side navigation (the folder tabs, links inside the site) never re-renders the root layout, so moving
//    around the site never replays it.
//  - The site never sets a cookie for it. The one exception is ct_skip_intro, an opt-out the end-to-end suite sets
//    so the loader never covers a page under test; nothing in the site writes it.

export const SKIP_INTRO_COOKIE = "ct_skip_intro";

/**
 * How long the loader plays: one 5 s take, the owner's length (Dec 8, 2026). The camera goes from isometric to the top
 * view and back, and the cabinet files both folders, once each, ending at rest; then it fades. The timing lives in
 * CSS (entry-loader.css: --tca-cycle and the cover's tca-entry-out delay); the test checks the two agree.
 */
export const ENTRY_LOADER_MS = 5000;

/** The fade out (README: `complete()` hides the loader in 200 ms or less). None under reduced motion. */
export const ENTRY_LOADER_FADE_MS = 200;

/** Anything the reader does ends the loader at once, so it never stands between them and the page. */
export const ENTRY_LOADER_DISMISS_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

/** True only with the opt-out cookie set (by the end-to-end suite); every visitor sees the loader on each load. */
export function skipsIntro(value: string | undefined | null): boolean {
  return value === "1";
}
