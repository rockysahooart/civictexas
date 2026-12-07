import { describe, expect, it } from "vitest";
import { AREAS, AREA_CHOICES } from "./areas";
import { CHOICES } from "./choices";

describe("personalization areas", () => {
  it("are the four named areas", () => {
    expect(AREAS.map((a) => a.title)).toEqual(["Home & family", "Health & wellbeing", "Money & everyday life", "Work & business"]);
  });

  it("hold every option exactly once", () => {
    const ids = AREA_CHOICES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual([...CHOICES.keys()].sort());
  });

  it("keep life options in the first three areas and work options in Work & business", () => {
    for (const area of AREAS) {
      for (const g of area.groups) {
        for (const o of g.options) {
          if (area.id === "work") expect(o.choice.kind === "work" || g.key === "work", o.choice.id).toBe(true);
          else expect(o.choice.kind, o.choice.id).toBe("life");
        }
      }
    }
  });
});
