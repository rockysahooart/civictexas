// Help Mode preference. Stored in a first-party cookie (not an account) so the
// server can render the right state on the first paint: no hydration mismatch,
// no flash of help content. Pure functions so they can be tested.

export const HELP_COOKIE = "ct_help";
export const HELP_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export type HelpPreference = "on" | "off";

/** Help Mode is off unless the visitor turned it on. */
export function parseHelpPreference(value: string | undefined | null): HelpPreference {
  return value === "on" ? "on" : "off";
}

export function serializeHelpCookie(pref: HelpPreference, secure: boolean): string {
  return [
    `${HELP_COOKIE}=${pref}`,
    "Path=/",
    `Max-Age=${HELP_COOKIE_MAX_AGE}`,
    "SameSite=Lax",
    secure ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}
