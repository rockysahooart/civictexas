// Which calendar dates concern what a visitor chose on For you, and why, in words they can check. Runs in the
// browser against the visitor's own choices; nothing is sent.
//
// Two kinds of evidence, never mixed up:
// - A bill on the date (on a meeting's agenda, or taking effect) is one the front page already matched to a
//   choice, from its reviewed, cited summary.
// - A meeting's own words (its agenda, the agencies a Sunset hearing reviews) name a group a choice recognizes,
//   with the same name patterns the front page uses. That says the agenda mentions it, nothing more.
import type { CalendarEvent } from "./calendar";
import { CHOICES, type Choice } from "./impact/choices";

export type ForYou = {
  /** Bills on this date that are relevant to the visitor's choices. */
  bills: string[];
  /** Words in the meeting's own text that a choice recognizes: "For someone who rents: the agenda mentions “tenants”". */
  mentions: { phrase: string; word: string }[];
};

const sentences = (texts: string[]) => texts.flatMap((t) => t.split(/(?<=[.;:!?])\s+/));

/** The first word or phrase of a meeting's text that a choice's name patterns recognize, outside its exclusions. */
export function mentionFor(choice: Choice, texts: string[]): string | null {
  for (const sentence of sentences(texts)) {
    if (choice.exclude.some((r) => r.test(sentence))) continue;
    for (const r of choice.include) {
      // The patterns are written for group names; an anchored one ("^employers") can't match inside prose.
      if (r.source.startsWith("^")) continue;
      const m = sentence.match(r);
      if (m && m[0].trim().length > 2) return m[0].trim();
    }
  }
  return null;
}

export function forYou(event: CalendarEvent, choiceIds: string[], billKeys: ReadonlySet<string> | null): ForYou | null {
  const bills = billKeys ? event.bills.filter((b) => billKeys.has(b.key)).map((b) => b.identifier) : [];
  const texts = event.kind === "hearing" || event.kind === "sunset" ? [...(event.agenda ?? [])] : [];
  const mentions: ForYou["mentions"] = [];
  if (texts.length > 0) {
    for (const id of choiceIds) {
      const choice = CHOICES.get(id);
      if (!choice) continue;
      const word = mentionFor(choice, texts);
      if (word) mentions.push({ phrase: choice.phrase, word });
    }
  }
  return bills.length > 0 || mentions.length > 0 ? { bills, mentions } : null;
}

/** Dates that apply to everyone: a session's dates and deadlines stay when the calendar is narrowed. */
export const appliesToEveryone = (e: CalendarEvent) => e.kind === "session" || e.kind === "deadline";
