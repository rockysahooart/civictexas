import { COVERAGE } from "@/config/coverage";
// Dates are shown in Texas (Central) time, where the Legislature records them.
const TZ = "America/Chicago";

/**
 * A calendar day from a `date` column or a "YYYY-MM-DD" string, such as a filing
 * or action date. The database driver turns those into midnight UTC, so they are
 * read in UTC; converting them to Texas time would show the day before.
 * For a moment in time (a `timestamptz`), use formatTimestampDate.
 */
export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "Unknown";
  const date = typeof value === "string" ? new Date(`${value}T12:00:00Z`) : value;
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

/**
 * The Texas calendar day of a moment in time, such as when a summary was
 * published or a record was checked. Read in UTC, an evening in Texas would show
 * as the next day.
 */
export function formatTimestampDate(value: Date | string | null | undefined): string {
  if (!value) return "Unknown";
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: TZ }).format(date);
}

export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "Unknown";
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: TZ,
    timeZoneName: "short",
  }).format(date);
}

/** Fixed in config/coverage.ts so pages, the watchdog and the transparency page agree. */
export function staleAfterHours(): number {
  return COVERAGE.staleAfterHours;
}

export function isStale(lastSynced: Date | string | null | undefined, now = new Date(), hours = staleAfterHours()) {
  if (!lastSynced) return true;
  const synced = typeof lastSynced === "string" ? new Date(lastSynced) : lastSynced;
  return now.getTime() - synced.getTime() > hours * 3600 * 1000;
}

export function relativeAge(value: Date | string, now = new Date()): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const minutes = Math.round((now.getTime() - date.getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} days ago`;
}
