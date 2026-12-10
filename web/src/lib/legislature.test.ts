import { describe, expect, it } from "vitest";
import {
  CHAMBER_SEATS,
  type Seat,
  categoriesFor,
  classifyVote,
  chartWidthPercent,
  gridColumns,
  gridLayout,
  SEAT,
  hemicycleLayout,
  orderSeats,
  partyBreakdown,
  seatCategory,
  tally,
  voteOutcome,
  voteThreshold,
} from "@/lib/legislature";

// Every motion wording found in production record votes (2026-12-03).
const MOTIONS: [string, string, string][] = [
  ["Amendment tabled", "procedural", "succeeded"],
  ["Amended", "amendment", "succeeded"],
  ["Amendment adopted as amended", "amendment", "succeeded"],
  ["Amendment fails of adoption", "amendment", "failed"],
  ["Amendment amended", "amendment", "succeeded"],
  ["Motion prevails", "procedural", "succeeded"],
  ["Motion fails", "procedural", "failed"],
  ["Passed", "final_passage", "succeeded"],
  ["Passed as amended", "final_passage", "succeeded"],
  ["Passed to 3rd reading as amended", "second_reading", "succeeded"],
  ["Passed to 3rd reading", "second_reading", "succeeded"],
  ["Passed to engrossment as amended", "second_reading", "succeeded"],
  ["House concurs in Senate amendment(s)", "concurrence", "succeeded"],
  ["Postponed", "procedural", "succeeded"],
  ["House adopts conference committee report", "conference_report", "succeeded"],
  ["Constitutional three day rule suspended", "rule_suspension", "succeeded"],
  ["Failed of adoption", "final_passage", "failed"],
  ["Substitute amendment to amendment fails", "amendment", "failed"],
  ["Adopted", "final_passage", "succeeded"],
  ["Calendars Committee rule adopted", "procedural", "succeeded"],
  ["Amendment as amended fails of adoption", "amendment", "failed"],
];

describe("vote classification", () => {
  it.each(MOTIONS)("%s", (motion, kind, outcome) => {
    expect(classifyVote(motion)).toBe(kind);
    expect(voteOutcome(motion)).toBe(outcome);
  });
  it("doesn't guess on missing wording", () => {
    expect(classifyVote(null)).toBe("unknown");
    expect(voteOutcome("")).toBe("unknown");
  });
});

describe("thresholds", () => {
  const counts = { yeas: 142, nays: 5, present_not_voting: 0, absent: 3 };

  it("final passage of a bill: simple majority of members voting", () => {
    expect(voteThreshold("final_passage", "HB", "house", counts)?.required).toBe(74);
  });
  it("joint resolutions: rule explained, no line drawn", () => {
    const t = voteThreshold("final_passage", "HJR", "house", counts)!;
    expect(t.required).toBeNull();
    expect(t.rule).toContain("100 of 150");
    expect(voteThreshold("final_passage", "SJR", "senate", counts)!.rule).toContain("21 of 31");
  });
  it("amendments: depends on the reading, so no line", () => {
    expect(voteThreshold("amendment", "HB", "house", counts)?.required).toBeNull();
  });
  it("three-day rule: four-fifths of members present and voting", () => {
    expect(voteThreshold("rule_suspension", "SB", "house", { yeas: 140, nays: 5, present_not_voting: 1, absent: 4 })?.required).toBe(116);
  });
  it("no threshold where the rule isn't verified", () => {
    for (const k of ["procedural", "concurrence", "conference_report", "second_reading", "unknown"] as const)
      expect(voteThreshold(k, "HB", "house", counts)).toBeNull();
  });
  it("no number without counts", () => {
    expect(voteThreshold("final_passage", "HB", "house", { yeas: null, nays: null, present_not_voting: null, absent: null })?.required).toBeNull();
  });
});

describe("layouts", () => {
  const inside = (p: { x: number; y: number }, b: { x: number; y: number; width: number; height: number }) =>
    p.x - SEAT.extent >= b.x && p.x + SEAT.extent <= b.x + b.width && p.y - SEAT.extent >= b.y && p.y + SEAT.extent <= b.y + b.height;

  it.each([CHAMBER_SEATS.house, CHAMBER_SEATS.senate, 148, 151, 1, 2, 7, 200])("hemicycle places exactly %i seats, none overlapping or clipped", (n) => {
    const { points, r, viewBox, baseline } = hemicycleLayout(n);
    expect(points).toHaveLength(n);
    for (let i = 0; i < points.length; i++)
      for (let j = i + 1; j < points.length; j++)
        expect(Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y)).toBeGreaterThanOrEqual(r * 2 + 1);
    // Every seat, with its selection and focus rings, inside the view box and clear of the baseline.
    for (const p of points) {
      expect(inside(p, viewBox)).toBe(true);
      expect(p.y + SEAT.extent).toBeLessThan(baseline!);
    }
    expect(baseline!).toBeLessThan(viewBox.y + viewBox.height);
  });

  it.each([CHAMBER_SEATS.house, CHAMBER_SEATS.senate, 1, 9, 10, 11])("grid places %i seats inside its view box", (n) => {
    const { points, viewBox } = gridLayout(n, gridColumns(n));
    expect(points).toHaveLength(n);
    for (const p of points) expect(inside(p, viewBox)).toBe(true);
  });

  it("draws House and Senate seats at the same scale", () => {
    for (const layout of ["hemi", "grid"] as const) {
      const make = (n: number) => (layout === "hemi" ? hemicycleLayout(n) : gridLayout(n, gridColumns(n)));
      const house = make(CHAMBER_SEATS.house);
      const senate = make(CHAMBER_SEATS.senate);
      expect(house.r).toBe(senate.r);
      // Rendered px per unit = container × percent / view box width; equal for both chambers.
      const scale = (l: typeof house) => chartWidthPercent(l.viewBox, layout) / l.viewBox.width;
      expect(scale(senate)).toBeCloseTo(scale(house), 6);
      expect(chartWidthPercent(house.viewBox, layout)).toBe(100);
    }
    // More seats than the House: scales down to fit rather than overflowing.
    expect(chartWidthPercent(hemicycleLayout(200).viewBox, "hemi")).toBe(100);
  });
});

const seat = (name: string, party: string | null, choice?: string, district: string | null = "1", hasRecord = true): Seat => ({
  key: name,
  name,
  party,
  district,
  choice,
  hasRecord,
});

describe("seat categories", () => {
  it("never turns a missing record into a vote", () => {
    const none = seat("", null, undefined, null, false);
    for (const mode of ["vote", "party", "participation", "district"] as const) expect(seatCategory(none, mode)).toBe("no_record");
  });
  it("keeps party and vote categories separate", () => {
    const party = categoriesFor("party").map((c) => c.color);
    const vote = categoriesFor("vote").filter((c) => c.key !== "no_record").map((c) => c.color);
    expect(party.filter((c) => vote.includes(c) && c !== "var(--viz-none)")).toEqual([]);
  });
  it("gives every category in a mode a distinct color or fill", () => {
    for (const mode of ["vote", "party", "participation", "district", "status"] as const) {
      const keys = categoriesFor(mode).map((c) => `${c.color}|${c.fill}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
  it("tallies match the input", () => {
    const seats = [seat("A", "Democratic", "yea"), seat("B", "Republican", "nay"), seat("C", null, "present_not_voting")];
    expect(tally(seats, "vote").map((t) => [t.category.key, t.count])).toEqual([
      ["yea", 1],
      ["nay", 1],
      ["present_not_voting", 1],
    ]);
    expect(tally(seats, "party").reduce((a, t) => a + t.count, 0)).toBe(3);
    expect(partyBreakdown(seats).map((r) => r.party)).toEqual(["Democratic", "Republican", "Party not matched"]);
  });
  it("orders seats by party then district, with no-record seats last", () => {
    const ordered = orderSeats([
      seat("", null, undefined, null, false),
      seat("R2", "Republican", undefined, "2"),
      seat("D9", "Democratic", undefined, "9"),
      seat("D3", "Democratic", undefined, "3"),
    ]);
    expect(ordered.map((s) => s.name)).toEqual(["D3", "D9", "R2", ""]);
  });
});
