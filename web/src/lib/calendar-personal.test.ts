import { describe, expect, it } from "vitest";
import type { CalendarEvent } from "./calendar";
import { appliesToEveryone, forYou, mentionFor } from "./calendar-personal";
import { CHOICES } from "./impact/choices";

const meeting = (agenda: string[], bills: string[] = []): CalendarEvent => ({
  id: "m",
  date: "2026-09-15",
  kind: "hearing",
  certainty: "official",
  title: "Public hearing: House Committee on State Affairs",
  source: "notice",
  bills: bills.map((b) => ({ key: `89R-${b}`, href: "#", identifier: b, caption: "" })),
  agenda,
});

describe("For you on the calendar", () => {
  it("names the word in a meeting's agenda that a choice recognizes", () => {
    const agenda = ["Study the effect of rising rents on tenants in urban areas."];
    expect(mentionFor(CHOICES.get("renter")!, agenda)).toBe("tenants");
    expect(forYou(meeting(agenda), ["renter", "veteran"], null)).toEqual({ bills: [], mentions: [{ phrase: CHOICES.get("renter")!.phrase, word: "tenants" }] });
  });

  it("respects a choice's exclusions and ignores anchored patterns", () => {
    // "Renters" of vehicles are not people who rent a home.
    expect(mentionFor(CHOICES.get("renter")!, ["Rules for renters of vehicles at airports."])).toBeNull();
    // "^employers" is written for a group's name, not prose.
    expect(mentionFor(CHOICES.get("small_business")!, ["The agency's employers survey."])).toBeNull();
  });

  it("marks a date whose bills the front page matched, and nothing else", () => {
    expect(forYou(meeting([], ["HB 4", "HB 5"]), ["renter"], new Set(["89R-HB 5"]))).toEqual({ bills: ["HB 5"], mentions: [] });
    expect(forYou(meeting(["Property tax relief."], ["HB 4"]), ["renter"], new Set())).toBeNull();
  });

  it("keeps dates that apply to everyone", () => {
    expect(appliesToEveryone({ ...meeting([]), kind: "deadline" })).toBe(true);
    expect(appliesToEveryone(meeting([]))).toBe(false);
  });
});
