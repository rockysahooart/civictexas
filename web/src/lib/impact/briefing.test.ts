import { describe, expect, it } from "vitest";
import { CHOICES, describeChoices, evidenceFor, knownChoices, reasonText } from "./choices";
import { developmentsSince, firstDate, keyDate, headlineOf, matchChoices, newProposals, publicStories, sentences, standingOf } from "./edition";
import { assessEligibility, type SummaryImpactContent } from "./eligibility";
import { billEvidence } from "./index";
import { lensCounts, possiblyRelated, type BriefingBill, type EligibleBill } from "./lenses";
import { sanitize, stored } from "../edition-preferences";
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

describe("eligibility", () => {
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

  it("accepts a summary without classification through the groups it names, with their cited effects", () => {
    const e = assessEligibility({ content: content({ population_impacts: undefined }), summaryCurrent: true, status: "filed" });
    expect(e.eligible).toBe(true);
    if (e.eligible) expect(e.analysis.impacts).toEqual([]);
  });

  it("holds back a summary of an earlier version when the text changes", () => {
    const e = assessEligibility({ content: content(), summaryCurrent: false, status: "filed" });
    expect(e).toMatchObject({ eligible: false, reason: "outdated", missing: ["current"] });
  });

  it("drops uncited, generic, unknown, 'general' and 'undetermined' classifications", () => {
    for (const impact of [
      { population: "renters", applicability: "direct", explanation: "Tenants would get ten days' notice before a hearing.", citations: [] },
      { population: "renters", applicability: "direct", explanation: "It applies.", citations: cite },
      { population: "not_a_group", applicability: "direct", explanation: "Tenants would get ten days' notice before a hearing.", citations: cite },
      { population: "renters", applicability: "general", explanation: "Tenants would get ten days' notice before a hearing.", citations: cite },
      { population: "renters", applicability: "undetermined", explanation: "Tenants would get ten days' notice before a hearing.", citations: cite },
    ]) {
      const e = assessEligibility({ content: content({ population_impacts: [impact] }), summaryCurrent: true, status: "filed" });
      expect(e.eligible && e.analysis.impacts.length).toBe(0);
      // Without a named group either, nothing says who it affects: it waits.
      const none = assessEligibility({ content: content({ population_impacts: [impact], affected_groups: [] }), summaryCurrent: true, status: "filed" });
      expect(none).toMatchObject({ eligible: false, reason: "incomplete" });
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

function bill(n: number, c: SummaryImpactContent | null, subjectIds: number[], extra: Partial<BriefingBill> = {}): BriefingBill {
  const e = assessEligibility({ content: c, summaryCurrent: true, status: "filed" });
  return {
    session_id: "90R", bill_type: "HB", bill_number: n, identifier: `HB ${n}`, chamber: "house",
    caption: "Relating to something.", status: "filed", filed_date: "2026-11-10", reviewed: c !== null,
    evidence: billEvidence(subjectIds.map((i) => SUBJECTS[i]), c?.population_impacts ?? null),
    subject_ids: subjectIds, last_action_date: "2026-11-10", last_action_text: null, last_synced_at: null, official_url: null,
    eligible: e.eligible, awaiting: e.eligible ? null : e.reason,
    analysis: e.eligible ? { ...e.analysis, ...headlineOf(e.analysis.overview, "HB"), effective: null } : null,
    ...extra,
  };
}
const eligible = (bs: BriefingBill[]) => bs.filter((b): b is EligibleBill => b.eligible);

const nurseBill = bill(
  6,
  content({
    overview: { text: "HB 6 would limit how many patients a hospital can assign to one nurse on a shift." },
    population_impacts: [],
    affected_groups: [{ group: "Hospitals", effect: "Would have to staff each unit at the ratios the bill sets.", basis: "stated", citations: cite }],
  }),
  [2],
);
const nameOnly = bill(
  7,
  content({
    overview: { text: "HB 7 would require landlords to return security deposits within fourteen days of move-out." },
    population_impacts: [],
    affected_groups: [{ group: "Tenants who paid a deposit", effect: "Would get their deposit back within fourteen days.", basis: "stated", citations: cite }],
  }),
  [0],
);

describe("matching a reader's choices", () => {
  const qualifying = bill(1, content(), [0]);
  const subjectOnly = bill(2, null, [0, 1]); // filed under housing subjects, no analysis
  const other = bill(3, content({
    population_impacts: [{ population: "veterans", applicability: "indirect", explanation: "Veterans' homes would be counted the same way as others.", citations: cite }],
    affected_groups: [{ group: "Veterans who own homes", effect: "Their homes would be counted the same way as others.", basis: "stated", citations: cite }],
  }), [0]);
  const bills = [qualifying, subjectOnly, other, nameOnly];

  it("matches by reviewed impact or a named group, never by official subject alone", () => {
    const m = matchChoices(eligible(bills), ["renter"]);
    expect(m.map((x) => x.bill.identifier)).toEqual(["HB 1", "HB 7"]);
    expect(m[0].evidence[0]).toMatchObject({ impacts: [{ population: "renters", level: "direct" }] });
    expect(reasonText(m[1].evidence[0])).toMatchObject({ source: "named", label: "Tenants who paid a deposit" });
  });

  it("lists bills that are only related by subject separately, as possibly related", () => {
    const related = possiblyRelated(bills, SUBJECTS, [{ kind: "circumstances", id: "housing" }]);
    expect(related.map((b) => b.identifier)).toEqual(["HB 2"]);
    expect(lensCounts(bills, SUBJECTS, "circumstances").housing.awaiting).toBe(1);
  });

  it("lists each bill once when choices overlap, with every reason", () => {
    const both = bill(4, content({
      population_impacts: [
        { population: "renters", applicability: "direct", explanation: "Tenants would get ten days' notice before a hearing.", citations: cite },
        { population: "parents", applicability: "conditional", explanation: "Parents with children at home would get extra time to move.", condition: "children at home", citations: cite },
      ],
    }), [0]);
    const m = matchChoices(eligible([both]), ["renter", "parent"]);
    expect(m).toHaveLength(1);
    expect(m[0].evidence.map((e) => e.choice.id)).toEqual(["renter", "parent"]);
  });

  it("lets an occupation inherit its field: a bill naming hospitals reaches a nurse, and says so", () => {
    const m = matchChoices(eligible([nurseBill]), ["healthcare.nurse"]);
    expect(m).toHaveLength(1);
    const nurse = CHOICES.get("healthcare.nurse")!;
    const r = reasonText(m[0].evidence[0]);
    expect(r.label).toBe("Hospitals");
    expect(nurse.own.some((p) => p.test(r.label))).toBe(false);
    expect(matchChoices(eligible([nurseBill]), ["healthcare"])).toHaveLength(1);
    expect(matchChoices(eligible([nurseBill]), ["education.teacher"])).toHaveLength(0);
  });

  it("does not match excluded names", () => {
    const b = bill(8, content({
      overview: { text: "HB 8 would change how manufactured home communities report lot rents to the state." },
      population_impacts: [],
      affected_groups: [{ group: "Owners of manufactured home communities", effect: "Would have to report lot rents to the state each year.", basis: "stated", citations: cite }],
    }), [0]);
    expect(matchChoices(eligible([b]), ["manufacturing_logistics"])).toHaveLength(0);
  });

  it("places food assistance and individual rights only on the people the bill names, not institutions or ballots", () => {
    const names = (id: string, n: string) => {
      const c = CHOICES.get(id)!;
      return c.include.some((p) => p.test(n)) && !c.exclude.some((p) => p.test(n));
    };
    expect(names("food", "People who use SNAP or WIC benefits")).toBe(true);
    expect(names("food", "Needy or low-income people served by food banks and local food programs")).toBe(true);
    expect(names("food", "Food banks headquartered in Texas")).toBe(false);
    expect(names("food", "Businesses, nonprofits, cooperatives, universities, and government entities that want to build or improve grocery stores")).toBe(false);
    expect(names("rights", "Qualified voters who will be in the second or third trimester of pregnancy on election day")).toBe(true);
    expect(names("rights", "People whose personal information is held in business records shared with AI vendors")).toBe(true);
    // Deciding a constitutional amendment or a tax rate is a vote, not a change to anyone's rights.
    expect(names("rights", "Texas voters")).toBe(false);
    expect(names("rights", "Voters in a taxing unit")).toBe(false);
    expect(names("rights", "People applying to register a vehicle")).toBe(false);
    expect(names("rights", "People eligible to vote who are not registered")).toBe(true);
    expect(names("rights", "People who apply for a ballot to be voted by mail")).toBe(true);
    expect(names("rights", "People treated differently because of their actual or perceived race")).toBe(true);
    // The officials, offices and courts that run elections or answer records requests are not the people whose rights change.
    expect(names("rights", "Election officers serving at polling places")).toBe(false);
    expect(names("rights", "Presiding judges of polling places")).toBe(false);
    expect(names("rights", "Counties that hold elections with polling places")).toBe(false);
    expect(names("rights", "Voter registration offices")).toBe(false);
    expect(names("rights", "Commissioners courts that approve countywide polling places")).toBe(false);
    expect(names("rights", "Voters who say they served in the armed forces")).toBe(false);
  });

  it("keeps agency staff and foster families out of caring for a relative", () => {
    const caregiver = CHOICES.get("caregiver")!;
    const names = (n: string) => caregiver.include.some((p) => p.test(n)) && !caregiver.exclude.some((p) => p.test(n));
    expect(names("Unpaid caregivers who own their home")).toBe(true);
    expect(names("Parents and caregivers of children who get home and community-based services")).toBe(true);
    expect(names("Caregivers and administrators of licensed child-placing agencies")).toBe(false);
    expect(names("Foster and kinship caregivers of infants in Department of Family and Protective Services conservatorship")).toBe(false);
  });

  it("has evidence only when the summary gives some", () => {
    const renter = CHOICES.get("renter")!;
    expect(evidenceFor(renter, other.analysis!)).toBeNull();
  });
});

describe("the public edition", () => {
  it("never puts a stopped bill in the stories, and leads with the broadest reach", () => {
    const broad = bill(10, content({
      population_impacts: [
        { population: "renters", applicability: "direct", explanation: "Tenants would get ten days' notice before a hearing.", citations: cite },
        { population: "homeowners", applicability: "direct", explanation: "Homeowners who rent rooms would have to give the same notice.", citations: cite },
      ],
    }), [0]);
    const vetoed = bill(11, content(), [0], { status: "vetoed" });
    const stories = publicStories(eligible([nameOnly, broad, vetoed]), 5);
    expect(stories[0].identifier).toBe("HB 10");
    expect(stories.map((b) => b.identifier)).not.toContain("HB 11");
    expect(standingOf({ status: "vetoed", bill_type: "HB" })).toBe("stopped");
    expect(standingOf({ status: "signed", bill_type: "HB" })).toBe("law");
    expect(standingOf({ status: "filed_with_secretary_of_state", bill_type: "HJR" })).toBe("proposal");
    expect(standingOf({ status: "filed", bill_type: "HB" })).toBe("proposal");
  });

  it("finds new proposals and developments by official dates only", () => {
    const fresh = bill(12, content(), [0], { filed_date: "2026-12-01", last_action_date: "2026-12-01" });
    const acted = bill(13, content(), [0], { filed_date: "2026-11-10", last_action_date: "2026-12-03" });
    const old = bill(14, content(), [0], { filed_date: "2026-11-10", last_action_date: "2026-11-10" });
    const m = matchChoices(eligible([fresh, acted, old]), ["renter"]);
    const now = new Date("2026-12-07T18:00:00Z");
    expect(newProposals(m, now).map((x) => x.bill.identifier)).toEqual(["HB 12"]);
    expect(developmentsSince(m, "2026-11-20").map((d) => [d.match.bill.identifier, d.kind])).toEqual([
      ["HB 13", "action"],
      ["HB 12", "filed"],
    ]);
    // Nothing from the day of the last visit repeats.
    expect(developmentsSince(m, "2026-12-03").map((d) => d.match.bill.identifier)).toEqual([]);
  });

  it("reads a date only as the summary states it", () => {
    expect(firstDate("This Act takes effect September 1, 2027.")).toBe("September 1, 2027");
    expect(firstDate("Takes effect immediately if it receives two-thirds of the vote.")).toBeNull();
    expect(firstDate(null)).toBeNull();
    expect(keyDate("The amendment would go to voters at an election on November 2, 2027.")).toEqual({ kind: "election", date: "November 2, 2027" });
    expect(keyDate("This Act takes effect September 1, 2027.")).toEqual({ kind: "effective", date: "September 1, 2027" });
  });
});

describe("headlines", () => {
  it("puts the change first and names the kind of measure", () => {
    expect(headlineOf("HB 1051 would raise the Texas minimum wage to $15 an hour by 2029. It also indexes it.", "HB")).toEqual({
      headline: "This bill would raise the Texas minimum wage to $15 an hour by 2029",
      deck: "It also indexes it.",
    });
  });

  it("leads with what a joint resolution would do when its first sentence only says what it is", () => {
    const h = headlineOf("HJR 35 proposes a change to the Texas Constitution. It would let voters cap appraisal increases at 5 percent. It needs voter approval.", "HJR");
    expect(h.headline).toBe("This proposed amendment would let voters cap appraisal increases at 5 percent");
    expect(h.deck).toBe("Proposes a change to the Texas Constitution. It needs voter approval.");
  });

  it("leads with what a new chapter would do, not where it goes", () => {
    const h = headlineOf("HB 808 would add a new Chapter 83 to the Texas Labor Code. The chapter would require employers to give paid sick leave. It starts in 2028.", "HB");
    expect(h.headline).toBe("This bill would require employers to give paid sick leave");
    expect(h.deck).toBe("Would add a new Chapter 83 to the Texas Labor Code. It starts in 2028.");
  });

  it("says \"This law\" for a bill that became law, only where the verb can be safely put in the present", () => {
    const law = (o: string) => headlineOf(o, "HB", "signed").headline;
    expect(law("HB 9 would require landlords to repair air conditioning.")).toBe("This law requires landlords to repair air conditioning");
    expect(law("HB 9 would apply the cap to cities.")).toBe("This law applies the cap to cities");
    expect(law("HB 9 would establish a fund.")).toBe("This law establishes a fund");
    expect(law("HB 9 would have the agency report.")).toBe("This law has the agency report");
    expect(law("HB 9 would also require a report.")).toBe("This bill would also require a report");
    // Two verbs: keep the bill's own words.
    expect(law("HB 9 would raise the wage and index it to inflation.")).toBe("This bill would raise the wage and index it to inflation");
    // A proposal is never called a law, and a resolution keeps its noun.
    expect(headlineOf("HB 9 would require a report.", "HB", "in_committee").headline).toBe("This bill would require a report");
    expect(headlineOf("HCR 9 would honor a team.", "HCR", "signed").headline).toBe("This resolution would honor a team");
  });

  it("does not split at section numbers or abbreviations", () => {
    expect(sentences("It amends Sec. 11.13 of the Tax Code. It applies in the U.S. only.")).toHaveLength(2);
  });
});

describe("preferences and text", () => {
  it("keeps only known choices", () => {
    expect(knownChoices(["renter", "nope", 3, "healthcare.nurse", "renter"])).toEqual(["renter", "healthcare.nurse"]);
    expect(sanitize({ choices: ["renter", "nope"], remember: true, lastVisit: "2026-12-01" })).toEqual({
      choices: ["renter"],
      remember: true,
      rememberIdentity: false,
      lastVisit: "2026-12-01",
    });
    // Remembering is only ever an explicit choice: anything but true is off.
    expect(sanitize({ choices: ["renter"], remember: "yes" }).remember).toBe(false);
    expect(sanitize({ choices: "renter", lastVisit: "yesterday" })).toEqual({
      choices: [],
      remember: false,
      rememberIdentity: false,
      lastVisit: null,
    });
  });

  it("keeps identity choices on the device only with their own consent", () => {
    const chosen = ["renter", "religion", "race_ethnicity"];
    // Not remembered: nothing is stored.
    expect(stored({ choices: chosen, remember: false, rememberIdentity: true, lastVisit: null })).toBeNull();
    // Remembered, identity not: the identity choices are left out.
    expect(stored({ choices: chosen, remember: true, rememberIdentity: false, lastVisit: null })?.choices).toEqual(["renter"]);
    // Both: everything.
    expect(stored({ choices: chosen, remember: true, rememberIdentity: true, lastVisit: null })?.choices).toEqual(chosen);
    // A stored value that claims identity consent without remember, or anything but true, is not consent.
    expect(sanitize({ choices: chosen, remember: false, rememberIdentity: true }).rememberIdentity).toBe(false);
    expect(sanitize({ choices: chosen, remember: true, rememberIdentity: "yes" }).rememberIdentity).toBe(false);
  });

  it("matches identity choices only through classified impacts, never named groups", () => {
    const analysis = {
      impacts: [],
      affected: [{ group: "People of any religion or race", effect: "Could be protected.", basis: "stated", sections: ["SECTION 1"] }],
    } as unknown as Parameters<typeof evidenceFor>[1];
    for (const id of ["race_ethnicity", "sex", "gender_identity", "religion"]) expect(evidenceFor(CHOICES.get(id)!, analysis), id).toBeNull();
  });

  it("describes choices as one phrase", () => {
    expect(describeChoices(["renter", "parent", "healthcare"])).toBe("rents, is raising children and works in health care");
  });

  it("clips summaries at a sentence", () => {
    expect(clipSentences("One sentence here. Two sentences here. Three.", 30)).toBe("One sentence here.");
    expect(clipSentences("short", 30)).toBe("short");
  });
});
