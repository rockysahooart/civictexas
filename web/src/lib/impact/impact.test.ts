import { describe, expect, it } from "vitest";
import {
  CATEGORIES,
  POPULATIONS,
  coverageOf,
  explainMatch,
  matchBills,
  subjectEvidence,
  type IndexedBill,
} from "./index";

const bill = (id: string, evidence: IndexedBill["evidence"], filed = "2026-11-10"): IndexedBill => ({
  session_id: "90R", bill_type: "HB", bill_number: Number(id), identifier: `HB ${id}`, chamber: "house",
  caption: "Relating to something.", status: "filed", filed_date: filed, reviewed: false, evidence,
});
const reviewed = (level: "direct" | "conditional" | "indirect" | "general", explanation = "It would apply.") =>
  ({ source: "reviewed", level, explanation, condition: level === "conditional" ? "if enrolled" : null }) as const;

describe("impact taxonomy", () => {
  it("has unique ids and known categories", () => {
    const ids = POPULATIONS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const cats = new Set(CATEGORIES.map((c) => c.id));
    expect(POPULATIONS.every((p) => cats.has(p.category))).toBe(true);
  });

  it("reads official subject codes, naming before related", () => {
    const e = subjectEvidence(["HIGHER EDUCATION COORDINATING BOARD, TEXAS (V4280)", "Education--Higher--Tuition (I0233)"]);
    expect(e.college_students).toMatchObject({ level: "undetermined", strength: "named" });
    expect(subjectEvidence(["Retirement Systems--Teachers (I0726)"]).retirees).toMatchObject({ strength: "named" });
    expect(subjectEvidence(["Crimes--Miscellaneous (I0175)"])).toEqual({});
  });
});

describe("matching", () => {
  const bills = [
    bill("1", { college_students: reviewed("direct"), homeowners: reviewed("indirect") }),
    bill("2", { college_students: { source: "subject", level: "undetermined", strength: "named", subject: "Education--Higher--Tuition (I0233)" } }),
    bill("3", { homeowners: reviewed("conditional") }),
    bill("4", { older_adults: reviewed("general") }),
  ];
  const all = ["direct", "conditional", "indirect", "general", "undetermined"] as const;

  it("any-match returns bills matching at least one group, reviewed first", () => {
    const m = matchBills(bills, { populations: ["college_students", "homeowners"], mode: "any", levels: [...all] });
    expect(m.map((x) => x.bill.bill_number.toString())).toEqual(["1", "3", "2"]);
    expect(m[0].reasons).toHaveLength(2);
  });

  it("all-match requires every selected group", () => {
    const m = matchBills(bills, { populations: ["college_students", "homeowners"], mode: "all", levels: [...all] });
    expect(m.map((x) => x.bill.bill_number.toString())).toEqual(["1"]);
  });

  it("filters by level and keeps unclassified apart from reviewed", () => {
    const m = matchBills(bills, { populations: ["college_students"], mode: "any", levels: ["direct"] });
    expect(m.map((x) => x.bill.bill_number.toString())).toEqual(["1"]);
    const both = matchBills(bills, { populations: ["college_students"], mode: "any", levels: [...all] });
    expect(coverageOf(both)).toEqual({ reviewed: 1, unclassified: 1 });
  });

  it("returns nothing with no selection", () => {
    expect(matchBills(bills, { populations: [], mode: "any", levels: [...all] })).toEqual([]);
  });

  it("explains matches in plain words without claiming outcomes", () => {
    const p = POPULATIONS.find((x) => x.id === "college_students")!;
    expect(explainMatch(p, reviewed("direct", "Students could pay less tuition."))).toBe(
      "Applies directly. Students could pay less tuition.",
    );
    const text = explainMatch(p, bills[1].evidence.college_students);
    expect(text).toContain("Education--Higher--Tuition");
    expect(text).toContain("not yet checked");
    expect(text).not.toMatch(/\(I0233\)/);
  });
});
