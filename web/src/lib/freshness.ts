// How current a record is, decided in one place so every page says the same thing.
// The sync checks the Legislature's change index for the whole session, and only
// re-downloads bills that changed. So a bill was "checked" at the later of its own
// last download and its session's last successful check.
import { COVERAGE } from "@/config/coverage";

export type RecordFreshness = {
  /** When the record was last confirmed against the official source. */
  checkedAt: Date | null;
  /** True when no successful check happened within COVERAGE.staleAfterHours. */
  stale: boolean;
  /** The session ended long enough ago that its records are final; staleness doesn't apply. */
  final: boolean;
};

const toDate = (v: Date | string | null | undefined) => (v ? (v instanceof Date ? v : new Date(v)) : null);

export function sessionIsFinal(endDate: string | Date | null | undefined, now = new Date()): boolean {
  const end = toDate(endDate);
  return Boolean(end && now.getTime() - end.getTime() > COVERAGE.finalAfterDays * 86_400_000);
}

export function recordFreshness(
  input: { billSyncedAt: Date | string | null; sessionCheckedAt: Date | string | null; sessionEndDate: string | null },
  now = new Date(),
): RecordFreshness {
  const candidates = [toDate(input.billSyncedAt), toDate(input.sessionCheckedAt)].filter(Boolean) as Date[];
  const checkedAt = candidates.length ? new Date(Math.max(...candidates.map((d) => d.getTime()))) : null;
  const final = sessionIsFinal(input.sessionEndDate, now);
  const stale = !final && (!checkedAt || now.getTime() - checkedAt.getTime() > COVERAGE.staleAfterHours * 3_600_000);
  return { checkedAt, stale, final };
}

/** The Texas Legislative Council's change-index time ("12/04/2026 02:00:00 AM", Central time). */
export function parseUpstreamCursor(cursor: string | null | undefined): Date | null {
  const m = cursor ? /^(\d{2})\/(\d{2})\/(\d{4}) (\d{1,2}):(\d{2}):(\d{2}) (AM|PM)$/.exec(cursor.trim()) : null;
  if (!m) return null;
  const [, mo, d, y, h, mi, s, ap] = m;
  const hour = (Number(h) % 12) + (ap === "PM" ? 12 : 0);
  // Central time: find the UTC instant whose Chicago wall-clock time matches.
  const guess = Date.UTC(Number(y), Number(mo) - 1, Number(d), hour, Number(mi), Number(s));
  for (const offset of [6, 5]) {
    const t = new Date(guess + offset * 3_600_000);
    const wall = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago", hour12: false, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).format(t);
    if (wall.replace(/,/g, "") === `${mo}/${d}/${y} ${String(hour).padStart(2, "0")}:${mi}:${s}`) return t;
  }
  return new Date(guess + 6 * 3_600_000);
}
