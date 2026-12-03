import { describe, expect, it } from "vitest";
import { withSectionAnchors } from "@/lib/bill-text";
import { HELP_COOKIE, parseHelpPreference, serializeHelpCookie } from "@/lib/help/preference";
import { allHelpEntries, helpEntry, versionHelpId } from "@/lib/help/registry";
import {
  actionHelpId,
  effectiveDateExplanation,
  effectiveDateInfo,
  legalStanding,
  statusGuidance,
} from "@/lib/help/status-guidance";
import { safeStoredSearch } from "@/lib/search-params";

describe("help registry", () => {
  const entries = allHelpEntries();

  it("has unique ids and complete, sourced entries", () => {
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
    for (const e of entries) {
      expect(e.term.trim(), e.id).not.toBe("");
      expect(e.short.trim().length, e.id).toBeGreaterThan(20);
      expect(e.source.url, e.id).toMatch(/^(https:\/\/|\/)/);
      expect(e.reviewed, e.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(e.contexts.length, e.id).toBeGreaterThan(0);
    }
  });

  it("defines every term the brief requires", () => {
    const required = [
      "term.filed", "term.referred", "term.committee-substitute", "term.amendment", "term.engrossed",
      "term.enrolled", "term.passed", "term.enacted", "term.vetoed", "term.effective-date", "term.author",
      "term.sponsor", "term.coauthor", "term.cosponsor", "term.fiscal-note", "term.session", "term.record-vote",
    ];
    for (const id of required) expect(() => helpEntry(id)).not.toThrow();
  });

  it("throws on unknown ids so typos fail the build", () => {
    expect(() => helpEntry("term.nope")).toThrow();
  });

  it("never guesses that a committee version is a substitute", () => {
    expect(versionHelpId("Enrolled")).toBe("term.enrolled");
    expect(versionHelpId("Engrossed")).toBe("term.engrossed");
    expect(versionHelpId("Introduced")).toBe("term.introduced");
    expect(versionHelpId("House Committee Report")).toBe("reading.versions");
  });

  it("every id actionHelpId can return exists", () => {
    for (const d of ["Filed", "Referred to Education", "Committee substitute considered", "Amendment(s) offered",
      "Record vote", "Reported engrossed", "Reported enrolled", "Vetoed by the Governor", "Effective on 9/1/25", "Passed"]) {
      const id = actionHelpId(d);
      expect(id, d).not.toBeNull();
      expect(() => helpEntry(id!)).not.toThrow();
    }
    expect(actionHelpId("Placed on General State Calendar")).toBeNull();
  });
});

describe("help preference", () => {
  it("defaults to off for missing or unexpected values", () => {
    expect(parseHelpPreference(undefined)).toBe("off");
    expect(parseHelpPreference("yes")).toBe("off");
    expect(parseHelpPreference("on")).toBe("on");
  });

  it("serializes a site-wide, lax cookie, secure on https", () => {
    const c = serializeHelpCookie("on", true);
    expect(c.startsWith(`${HELP_COOKIE}=on;`)).toBe(true);
    expect(c).toContain("Path=/");
    expect(c).toContain("SameSite=Lax");
    expect(c).toContain("Secure");
    expect(serializeHelpCookie("off", false)).not.toContain("Secure");
  });
});

describe("legal standing", () => {
  it("only signed or unsigned-into-law bills are enacted", () => {
    expect(legalStanding("signed", "HB")).toBe("enacted");
    expect(legalStanding("became_law_without_signature", "SB")).toBe("enacted");
    expect(legalStanding("sent_to_governor", "HB")).toBe("passed_legislature");
    expect(legalStanding("vetoed", "HB")).toBe("not_enacted");
    expect(legalStanding("in_committee", "HB")).toBe("proposed");
  });

  it("joint resolutions need voters; simple resolutions never become law", () => {
    expect(legalStanding("filed_with_secretary_of_state", "HJR")).toBe("awaiting_voters");
    expect(legalStanding("passed_both_chambers", "HCR")).toBe("resolution_adopted");
    expect(legalStanding("passed_both_chambers", "HB")).toBe("passed_legislature");
  });
});

describe("effective dates", () => {
  const actions = [
    { description: "Signed by the Governor", action_date: "2025-06-20" },
    { description: "Effective on 9/1/25", action_date: "2025-06-20" },
  ];

  it("quotes the official action and never computes a date", () => {
    const info = effectiveDateInfo("enacted", actions);
    expect(info).toEqual({ kind: "stated", text: "Effective on 9/1/25", actionDate: "2025-06-20" });
    expect(effectiveDateExplanation(info)).toContain('"Effective on 9/1/25"');
  });

  it("recognizes immediate and see-remarks actions", () => {
    expect(effectiveDateInfo("enacted", [{ description: "Effective immediately", action_date: null }]).kind).toBe("immediate");
    expect(effectiveDateInfo("enacted", [{ description: "See remarks for effective date", action_date: null }]).kind).toBe("see_remarks");
  });

  it("says nothing for bills that are not law, and admits a missing record", () => {
    expect(effectiveDateInfo("proposed", actions)).toEqual({ kind: "not_applicable" });
    expect(effectiveDateExplanation({ kind: "not_applicable" })).toBeNull();
    expect(effectiveDateInfo("enacted", [actions[0]])).toEqual({ kind: "not_recorded" });
  });
});

describe("status guidance", () => {
  const base = { hasText: true, hasFiscalNote: true, hasRecordVotes: false, stale: false };

  it("explains the stage without predicting outcomes", () => {
    const g = statusGuidance({ ...base, status: "sent_to_governor", billType: "HB" });
    expect(g.standingLabel).toBe("Passed the Legislature — not law yet");
    expect(g.stageExplanation).toMatch(/becomes law only after the Governor/);
    expect(g.missing).toEqual([]);
  });

  it("lists what the record doesn't show", () => {
    const g = statusGuidance({ status: "in_committee", billType: "HB", hasText: false, hasFiscalNote: false, hasRecordVotes: true, stale: true });
    expect(g.missing).toHaveLength(4);
  });

  it("does not ask for fiscal notes on simple resolutions", () => {
    const g = statusGuidance({ ...base, hasFiscalNote: false, status: "adopted", billType: "HR" });
    expect(g.missing).toEqual([]);
    expect(g.stageExplanation).toMatch(/do not create law/);
  });
});

describe("bill text section anchors", () => {
  it("anchors each SECTION and ARTICLE once and keeps every character", () => {
    const text = "AN ACT\nrelating to schools.\nSECTION 1. Text.\nARTICLE 2. More.\nSECTION 1.02. Sub.\nSECTION 1. Repeat.";
    const { segments, sections } = withSectionAnchors([{ kind: "text", text }]);
    expect(sections.map((s) => s.id)).toEqual(["sec-1", "art-2", "sec-1-02"]);
    const rebuilt = segments.map((s) => ("text" in s ? s.text : "")).join("");
    expect(rebuilt).toBe(text);
  });

  it("ignores section references inside sentences", () => {
    const { sections } = withSectionAnchors([{ kind: "add", text: "as provided by SECTION 3. of this Act" }]);
    expect(sections).toEqual([]);
  });
});

describe("remembered search", () => {
  it("accepts plain query strings only", () => {
    expect(safeStoredSearch("?q=school+finance&session=89R&page=2")).toBe("?q=school+finance&session=89R&page=2");
    expect(safeStoredSearch("//evil.example")).toBe("");
    expect(safeStoredSearch("?q=<script>")).toBe("");
    expect(safeStoredSearch("?next=https://evil.example")).toBe("");
    expect(safeStoredSearch(null)).toBe("");
  });
});
