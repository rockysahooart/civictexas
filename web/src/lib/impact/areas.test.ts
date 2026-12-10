import { describe, expect, it } from "vitest";
import { AREAS, areaIds, chosenCount, isChosen, isOn, shownCount, toggleOption, toggleShown } from "./areas";
import { CHOICES } from "./choices";

describe("personalization areas", () => {
  it("are the five named areas, Identity & community last, beneath Work & business", () => {
    expect(AREAS.map((a) => a.title)).toEqual([
      "Home & family",
      "Health & wellbeing",
      "Money & everyday life",
      "Work & business",
      "Identity & community",
    ]);
  });

  it("offer six to eight broad choices each; Identity & community offers its four characteristics", () => {
    const identity = AREAS.find((a) => a.id === "identity")!;
    expect(identity.options.map((o) => o.label)).toEqual(["Race and ethnicity", "Sex", "Gender identity", "Religion or belief"]);
    for (const area of AREAS.filter((a) => a !== identity)) {
      expect(area.options.length, area.title).toBeGreaterThanOrEqual(6);
      expect(area.options.length, area.title).toBeLessThanOrEqual(8);
    }
  });

  it("cover every granular option exactly once across the areas, so no coverage is lost", () => {
    const ids = AREAS.flatMap(areaIds);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual([...CHOICES.keys()].sort());
  });

  it("offer every occupation as a refinement of its own field", () => {
    for (const c of CHOICES.values()) {
      if (!c.parent) continue;
      const owner = AREAS.flatMap((a) => a.options).find((o) => o.refinements.some((r) => r.id === c.id));
      expect(owner?.ids, c.id).toContain(c.parent);
    }
  });

  it("keep life options in the first three areas and work options in Work & business", () => {
    for (const area of AREAS) {
      for (const id of areaIds(area)) {
        const c = CHOICES.get(id)!;
        if (area.id === "work") expect(c.kind === "work" || c.group === "work", id).toBe(true);
        else expect(c.kind, id).toBe("life");
      }
    }
  });

  it("tick a broad choice as all its options, and untick it with its refinements", () => {
    const health = AREAS.find((a) => a.id === "work")!.options.find((o) => o.key === "health-care")!;
    const place = AREAS.find((a) => a.id === "money")!.options.find((o) => o.key === "place")!;
    let chosen = toggleOption(place, ["renter"]);
    expect(chosen.sort()).toEqual(["border", "coast", "renter", "rural"]);
    expect(isChosen(place, new Set(chosen))).toBe(true);
    chosen = toggleOption(place, chosen);
    expect(chosen).toEqual(["renter"]);
    // A job chosen on its own doesn't tick its field; unticking the field clears the job too.
    expect(isChosen(health, new Set(["healthcare.nurse"]))).toBe(false);
    expect(toggleOption(health, ["healthcare", "healthcare.nurse"])).toEqual([]);
  });

  it("count what a visitor sees as chosen", () => {
    const money = AREAS.find((a) => a.id === "money")!;
    expect(chosenCount(money, new Set(["rural", "border", "taxes"]))).toBe(2);
    const work = AREAS.find((a) => a.id === "work")!;
    expect(chosenCount(work, new Set(["healthcare.nurse", "finance.insurance_agent", "technology"]))).toBe(3);
  });

  it("show a field ticked when only one of its jobs is chosen, and untick both together", () => {
    const work = AREAS.find((a) => a.id === "work")!;
    const health = work.options.find((o) => o.key === "health-care")!;
    expect(isOn(health, new Set(["healthcare.nurse"]))).toBe(true);
    expect(shownCount(work, new Set(["healthcare.nurse", "technology"]))).toBe(2);
    expect(toggleShown(health, ["healthcare.nurse", "renter"])).toEqual(["renter"]);
    expect(toggleShown(health, ["renter"]).sort()).toEqual(["healthcare", "renter"]);
  });

  it("label every circumstance in the first person; identity names a characteristic, never the visitor's own", () => {
    for (const a of AREAS) {
      for (const o of a.options) {
        if (a.id === "identity") expect(o.label, o.key).not.toMatch(/^(I|I’m|My)\b/);
        else expect(o.label, o.key).toMatch(/^(I|I’m|My) /);
      }
    }
  });

  it("match identity only through classified, cited impacts: no name patterns, no official subjects", () => {
    for (const id of AREAS.find((a) => a.id === "identity")!.options.flatMap((o) => o.ids)) {
      const c = CHOICES.get(id)!;
      expect(c.include, id).toEqual([]);
      expect(c.lens, id).toBeNull();
      expect(c.populations.length, id).toBeGreaterThan(0);
    }
  });
});
