import { describe, expect, it } from "vitest";
import { parseUpstreamCursor, recordFreshness, sessionIsFinal, sessionUpdateState } from "./freshness";

const NOW = new Date("2026-12-04T20:00:00Z");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000);

describe("record freshness", () => {
  it("uses the session's last check for bills the incremental sync didn't need to re-download", () => {
    const f = recordFreshness({ billSyncedAt: hoursAgo(50), sessionCheckedAt: hoursAgo(1), sessionEndDate: null }, NOW);
    expect(f.checkedAt).toEqual(hoursAgo(1));
    expect(f.stale).toBe(false);
  });

  it("is stale after 6 hours without a successful check", () => {
    expect(recordFreshness({ billSyncedAt: hoursAgo(7), sessionCheckedAt: hoursAgo(6.5), sessionEndDate: null }, NOW).stale).toBe(true);
    expect(recordFreshness({ billSyncedAt: hoursAgo(9), sessionCheckedAt: hoursAgo(5.9), sessionEndDate: null }, NOW).stale).toBe(false);
    expect(recordFreshness({ billSyncedAt: null, sessionCheckedAt: null, sessionEndDate: null }, NOW).stale).toBe(true);
  });

  it("treats a concluded session as a final record, never stale", () => {
    const f = recordFreshness({ billSyncedAt: hoursAgo(500), sessionCheckedAt: hoursAgo(480), sessionEndDate: "2025-06-02" }, NOW);
    expect(f).toMatchObject({ final: true, stale: false });
    expect(sessionIsFinal("2026-11-30", NOW)).toBe(false);
    expect(sessionIsFinal(null, NOW)).toBe(false);
  });

  it("reads the Legislature's change-index time as Central time", () => {
    expect(parseUpstreamCursor("12/04/2026 02:00:00 AM")).toEqual(new Date("2026-12-04T08:00:00Z")); // CST
    expect(parseUpstreamCursor("07/04/2026 02:30:00 PM")).toEqual(new Date("2026-07-04T19:30:00Z")); // CDT
    expect(parseUpstreamCursor("not a date")).toBeNull();
  });
});

describe("sessionUpdateState", () => {
  const NOW2 = new Date("2026-12-07T12:00:00Z");
  const ago = (h: number) => new Date(NOW2.getTime() - h * 3_600_000);
  it("separates our delayed check from a quiet Legislature", () => {
    // Checked an hour ago; the Legislature's last change was Dec. 5, 2 a.m. Central (54 hours earlier): quiet, not delayed.
    expect(sessionUpdateState({ checkedAt: ago(1), upstreamCursor: "12/05/2026 02:00:00 AM", sessionEndDate: null }, NOW2)).toBe("quiet");
    // Same quiet Legislature, but our own check is 7 hours old: that is our delay.
    expect(sessionUpdateState({ checkedAt: ago(7), upstreamCursor: "12/05/2026 02:00:00 AM", sessionEndDate: null }, NOW2)).toBe("delayed");
    expect(sessionUpdateState({ checkedAt: ago(1), upstreamCursor: "12/07/2026 04:00:00 AM", sessionEndDate: null }, NOW2)).toBe("current");
    expect(sessionUpdateState({ checkedAt: ago(1), upstreamCursor: null, sessionEndDate: null }, NOW2)).toBe("current");
    expect(sessionUpdateState({ checkedAt: ago(100), upstreamCursor: null, sessionEndDate: "2025-06-02" }, NOW2)).toBe("final");
  });
});
