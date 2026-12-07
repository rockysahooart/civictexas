import { describe, expect, it } from "vitest";
import { assessEligibility, type SummaryImpactContent } from "./eligibility";
import { billEvidence } from "./index";
import {
  CIRCUMSTANCES,
  PROFESSIONS,
  awaitingFor,
  groupBriefing,
  lensCounts,
  lensHasGroups,
  matchLenses,
  professionSections,
  type BriefingBill,
} from "./lenses";
import { sanitize } from "../preferences";
import { clipSentences } from "../typography";

const cite = [{ section: "SECTION 2", quote: "a quoted passage" }];
const content = (over: Partial<SummaryImpactContent> = {}): SummaryImpactContent => ({
  overview: { text: "HB 1 would change how renters are notified before an eviction hearing in justice court." },
  population_impacts: [
    { population: "renters", applicability: "direct", explanation: "Tenants would get ten days' notice before a hearing.", condition: null, citations: cite },
  ],
  affected_groups: [{ group: "Tenants in eviction cases", effect: "Would receive written notice ten days before a hearing.", basis: "stated", citations: cite }],
  exceptions_and_conditions: [{ text: "Does not apply to commercial leases.", citations: cite }],
  ...over,
});

describe("eligibility for personalized discovery", () => {
  it("accepts a current, cited, classified summary", () => {
    const e = assessEligibility({ content: content(), summaryCurrent: true, status: "filed" });
    expect(e.eligible).toBe(true);
    if (e.eligible) {
      expect(e.analysis.impacts[0]).toMatchObject({ population: "renters", level: "direct", sections: ["SECTION 2"] });
      expect(e.analysis.affected[0].group).toBe("Tenants in eviction cases");
      expect(e.analysis.exceptions).toHaveLength(1);
    }
  });

  it("holds back a bill with no summary", () => {
    expect(assessEligibility({ content: null, summaryCurrent: false, status: "filed" })).toMatchObject({ eligible: false, reason: "no_summary" });
  });

  it("holds back a summary written before impact classification", () => {
    const e = assessEligibility({ content: content({ population_impacts: undefined }), summaryCurrent: true, status: "filed" });
    expect(e).toMatchObject({ eligible: false, reason: "no_classification" });
  });

  it("holds back a summary of an earlier version when the text changes", () => {
    const e = assessEligibility({ content: content(), summaryCurrent: false, status: "filed" });
    expect(e).toMatchObject({ eligible: false, reason: "outdated", missing: ["current"] });
  });

  it("does not accept uncited, generic, unknown or 'general' classifications", () => {
    for (const impact of [
      { population: "renters", applicability: "direct", explanation: "Tenants would get ten days' notice before a hearing.", citations: [] },
      { population: "renters", applicability: "direct", explanation: "It applies.", citations: cite },
      { population: "not_a_group", applicability: "direct", explanation: "Tenants would get ten days' notice before a hearing.", citations: cite },
      { population: "renters", applicability: "general", explanation: "Tenants would get ten days' notice before a hearing.", citations: cite },
      { population: "renters", applicability: "undetermined", explanation: "Tenants would get ten days' notice before a hearing.", citations: cite },
    ]) {
      const e = assessEligibility({ content: content({ population_impacts: [impact] }), summaryCurrent: true, status: "filed" });
      expect(e).toMatchObject({ eligible: false, reason: "incomplete" });
    }
  });

  it("requires a named group with a cited effect, a real overview and a status", () => {
    expect(assessEligibility({ content: content({ affected_groups: [{ group: "People", effect: "Affected.", citations: cite }] }), summaryCurrent: true, status: "filed" }))
      .toMatchObject({ eligible: false, missing: ["who"] });
    expect(assessEligibility({ content: content({ overview: { text: "A bill." } }), summaryCurrent: true, status: "filed" }))
      .toMatchObject({ eligible: false, missing: ["summary"] });
    expect(assessEligibility({ content: content(), summaryCurrent: true, status: null })).toMatchObject({ eligible: false, missing: ["status"] });
  });
});

const SUBJECTS = ["Housing--General (I0616)", "Taxation--Property-Homestead Exemptions (I0790)", "Occupational Regulation--Health Occupations (I0540)"];

function indexed(n: number, c: SummaryImpactContent | null, subjectIds: number[], extra: Partial<BriefingBill> = {}): BriefingBill {
  const e = assessEligibility({ content: c, summaryCurrent: true, status: "filed" });
  return {
    session_id: "90R", bill_type: "HB", bill_number: n, identifier: `HB ${n}`, chamber: "house",
    caption: "Relating to something.", status: "filed", filed_date: "2026-11-10", reviewed: c !== null,
    evidence: billEvidence(subjectIds.map((i) => SUBJECTS[i]), c?.population_impacts ?? null),
    subject_ids: subjectIds, last_action_date: "2026-11-10", last_action_text: null, last_synced_at: null, official_url: null,
    eligible: e.eligible, awaiting: e.eligible ? null : e.reason, analysis: e.eligible ? e.analysis : null,
    ...extra,
  };
}

describe("briefings use only qualifying bills", () => {
  const qualifying = indexed(1, content(), [0]);
  const subjectOnly = indexed(2, null, [0, 1]); // filed under housing subjects, no analysis
  const otherGroup = indexed(3, content({ population_impacts: [{ population: "veterans", applicability: "indirect", explanation: "Veterans' homes would be counted the same way as others.", citations: cite }] }), [0]);
  const bills = [qualifying, subjectOnly, otherGroup];
  const housing = CIRCUMSTANCES.find((l) => l.id === "housing")!;

  it("matches by reviewed impact, never by official subject alone", () => {
    const m = matchLenses(bills, SUBJECTS, "circumstances", ["housing"]);
    expect(m.map((x) => x.bill.identifier)).toEqual(["HB 1"]);
    expect(m[0].reasons[0]).toMatchObject({ lens: { id: "housing" }, impacts: [{ population: "renters", level: "direct" }] });
  });

  it("counts subject-related bills that are waiting, without listing them", () => {
    expect(awaitingFor(bills, SUBJECTS, "circumstances", ["housing"])).toBe(1);
    expect(lensCounts(bills, SUBJECTS, "circumstances").housing).toEqual({ qualified: 1, awaiting: 1 });
  });

  it("lists each bill once when choices overlap", () => {
    const m = matchLenses([indexed(4, content({ population_impacts: [
      { population: "renters", applicability: "direct", explanation: "Tenants would get ten days' notice before a hearing.", citations: cite },
      { population: "parents", applicability: "conditional", explanation: "Parents with children at home would get extra time to move.", condition: "children at home", citations: cite },
    ] }), [0])], SUBJECTS, "circumstances", ["housing", "family"]);
    expect(m).toHaveLength(1);
    expect(m[0].reasons.map((r) => r.lens.id)).toEqual(["housing", "family"]);
    const groups = groupBriefing(m, new Date("2026-11-12T12:00:00Z"));
    expect(groups.flatMap((g) => g.matches)).toHaveLength(1);
  });

  it("puts nothing in a profession the analysis has no group for", () => {
    const healthcare = PROFESSIONS.find((l) => l.id === "healthcare")!;
    expect(lensHasGroups(healthcare)).toBe(false);
    const m = matchLenses([indexed(5, content(), [2])], SUBJECTS, "professions", ["healthcare"]);
    expect(m).toHaveLength(0);
    expect(professionSections(m, ["healthcare"])[0].total).toBe(0);
    expect(lensHasGroups(housing)).toBe(true);
  });
});

describe("preferences and text", () => {
  it("keeps only known choices", () => {
    expect(sanitize({ circumstances: ["housing", "nope"], professions: ["technology", 3], remember: "yes" })).toEqual({
      circumstances: ["housing"],
      professions: ["technology"],
      remember: true,
    });
  });

  it("clips summaries at a sentence", () => {
    expect(clipSentences("One sentence here. Two sentences here. Three.", 30)).toBe("One sentence here.");
    expect(clipSentences("short", 30)).toBe("short");
  });
});
