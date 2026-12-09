// The entry loader (components/entry/entry-loader.tsx): the archival filing-cabinet animation, shown once, on a
// visitor's first arrival. Pure functions and constants so they can be tested.
//
// "First arrival" is scoped to the browser session with a session cookie (no Max-Age, so the browser drops it when
// it closes), the pattern Help Mode already uses (lib/help/preference.ts):
//  - The server reads it, so a returning page never renders the loader at all: no flash, no hydration mismatch, and
//    nothing to hide before the first paint.
//  - Client-side navigation never re-renders the root layout, and the cookie is set as soon as the loader hydrates,
//    so reloads, internal links and pages opened in new tabs during the same session don't show it again.
// sessionStorage was the alternative. It is read only in the browser, so the server would render the loader on
// every page and a script would have to hide it before paint, and each new tab would count as a new arrival.

export const ENTRY_COOKIE = "ct_entered";

/**
 * The longest the loader may cover the page: one 8 s cycle of the mechanism, the shortest complete loop in the
 * motion spec (MOTION-SPEC.md, "Clocks"). It goes sooner, as soon as the page is ready or the reader does anything.
 */
export const ENTRY_LOADER_MAX_MS = 8000;

/** The fade out (README: `complete()` hides the loader in 200 ms or less). None under reduced motion. */
export const ENTRY_LOADER_FADE_MS = 200;

/** Anything the reader does ends the loader at once. */
export const ENTRY_LOADER_DISMISS_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

/** True when this browser session has already seen the loader. */
export function hasEntered(value: string | undefined | null): boolean {
  return value === "1";
}

/** A session cookie: no Max-Age or Expires, so it lasts until the browser closes. */
export function serializeEntryCookie(secure: boolean): string {
  return [`${ENTRY_COOKIE}=1`, "Path=/", "SameSite=Lax", secure ? "Secure" : ""].filter(Boolean).join("; ");
}

/** How much longer the loader may stay, given the time since navigation began (performance.now()). */
export function remainingMs(elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return ENTRY_LOADER_MAX_MS;
  return Math.max(0, ENTRY_LOADER_MAX_MS - elapsedMs);
}

/** The four status lines, cycling every 3 s (README, "Default status messages"). */
export const ENTRY_LOADER_MESSAGES = [
  "Retrieving legislative records",
  "Organizing information",
  "Finding relevant legislation",
  "Preparing your experience",
] as const;
