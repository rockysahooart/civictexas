import { describe, expect, it } from "vitest";
import { CHAMBER_SEATS, isPending, seatCategory } from "./legislature";
import { PREVIEW, previewApplies, previewCounts, previewIsDefault, previewSeats } from "./legislature-preview";

describe("90th Legislature preview", () => {
  it("has exactly one entry per seat in each chamber", () => {
    for (const chamber of ["house", "senate"] as const) {
      const districts = PREVIEW.seats.filter((s) => s.chamber === chamber).map((s) => Number(s.district));
      expect(districts).toHaveLength(CHAMBER_SEATS[chamber]);
      expect(new Set(districts).size).toBe(CHAMBER_SEATS[chamber]);
      expect(Math.min(...districts)).toBe(1);
      expect(Math.max(...districts)).toBe(CHAMBER_SEATS[chamber]);
    }
  });

  it("never names or assigns a party to a seat whose result isn't known", () => {
    const pending = PREVIEW.seats.filter((s) => s.status === "unconfirmed" || s.status === "opening");
    expect(pending.length).toBeGreaterThan(0);
    for (const s of pending) {
      expect(s.name).toBeUndefined();
      expect(s.party).toBeUndefined();
    }
    for (const s of previewSeats("house").concat(previewSeats("senate")).filter(isPending)) {
      expect(seatCategory(s, "party")).toBe("pending");
      expect(seatCategory(s, "status")).toBe("pending");
      expect(s.note).toBeTruthy();
    }
  });

  it("names a party for every expected member", () => {
    for (const s of PREVIEW.seats.filter((x) => x.status === "member_elect" || x.status === "returning" || x.status === "continuing")) {
      expect(s.name, `${s.chamber} ${s.district}`).toBeTruthy();
      expect(s.party, `${s.chamber} ${s.district}`).toBeTruthy();
    }
  });

  it("keeps the recount and close races unconfirmed", () => {
    const hd61 = PREVIEW.seats.find((s) => s.chamber === "house" && s.district === "61");
    expect(hd61?.status).toBe("unconfirmed");
    expect(hd61?.reason).toBe("recount");
  });

  it("counts add up to the chamber", () => {
    for (const chamber of ["house", "senate"] as const) {
      const c = previewCounts(chamber);
      const known = Object.values(c.parties).reduce((a, b) => a + b, 0);
      expect(known + c.pending).toBe(CHAMBER_SEATS[chamber]);
      expect(c.returning + c.memberElect + c.pending).toBe(CHAMBER_SEATS[chamber]);
    }
  });

  it("steps aside once member records for the 90th are stored", () => {
    expect(previewApplies([89])).toBe(true);
    expect(previewApplies([90, 89])).toBe(false);
  });

  it("becomes the page's default from the day members take office", () => {
    expect(previewIsDefault(new Date("2027-01-11T23:00:00-06:00"))).toBe(false);
    expect(previewIsDefault(new Date("2027-01-12T00:00:00-06:00"))).toBe(true);
  });
});
