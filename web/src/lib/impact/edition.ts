// The front page as an edition: what could change, for whom, and where each bill stands. Pure and client-safe, so
// the same selection runs on the server (the public edition) and in the visitor's browser (their own edition).
// Every headline, deck and reason is the reviewed summary's own text; nothing is written or inferred here.
import { CHOICES, FACETS, evidenceFor, type Choice, type Evidence } from "./choices";
import type { EligibleBill } from "./lenses";
import { legalStanding } from "../help/status-guidance";

/* ---- Headlines ------------------------------------------------------------------------------------------------ */

// Abbreviations that end with a period but don't end a sentence.
const ABBREVIATIONS = /(?:\b(?:Sec|Secs|No|Nos|Art|Ch|St|Inc|Co|Corp|Jr|Sr|Dr|Mr|Ms|Mrs|vs|etc|e\.g|i\.e|U\.S|Gov|Dept)\.)$/;

/** Split reviewed prose into sentences without breaking at "Sec. 11.13" or "U.S. Department". */
export function sentences(text: string): string[] {
  const parts = text.trim().split(/(?<=[.!?]["”’)]?)\s+(?=["“(]?[A-Z0-9])/);
  const out: string[] = [];
  for (const part of parts) {
    if (out.length > 0 && ABBREVIATIONS.test(out[out.length - 1])) out[out.length - 1] += ` ${part}`;
    else out.push(part);
  }
  return out.filter(Boolean);
}

const IDENTIFIER = /^(?:[HS](?:B|JR|CR|R)\s?\d+)\s+/;
const PRONOUN =
  /^(?:It|The bill|The resolution|The amendment|The proposed amendment|This bill|The Act|The new (?:chapter|subchapter|section|law|rules?)|The (?:chapter|subchapter|section))\s+/;
// A first sentence about the code's structure ("would add a new Chapter 83 to the Labor Code") says where the change
// goes, not what it does; the next sentence usually says what it does.
const STRUCTURAL = /^(?:would |proposes to )?(?:add|create|amend|change|rewrite|update)s? (?:a |an |the )?(?:new )?(?:sub)?(?:chapter|section|article)\b/i;
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

// Verbs whose present tense isn't the base form plus -s.
const IRREGULAR: Record<string, string> = { be: "is", have: "has", do: "does", go: "goes" };
/** "require" → "requires", "apply" → "applies", "establish" → "establishes". */
export function presentTense(verb: string): string {
  if (IRREGULAR[verb]) return IRREGULAR[verb];
  if (/(?:s|sh|ch|x|z)$/.test(verb)) return `${verb}es`;
  if (/[^aeiou]y$/.test(verb)) return `${verb.slice(0, -1)}ies`;
  return `${verb}s`;
}

/**
 * The headline of a bill that became law: "This law requires …" instead of "This bill would require …". Only when
 * that is a safe rewrite: one verb right after "would", a lowercase word that is plainly a verb, and no second verb
 * joined to it ("would raise … and require …" keeps "This bill would", which is still accurate: it says what the
 * text does, and the status says it became law).
 */
function asLaw(predicate: string): string | null {
  const m = predicate.match(/^would ([a-z]+)\b(.*)$/);
  if (!m || /\b(?:and|or)\s+(?:also\s+)?[a-z]+\s/.test(m[2]) || /\bwould\b/.test(m[2])) return null;
  // Not a base-form verb: an adverb ("would also", "would generally"), a participle or a plural.
  if (/^(?:also|not|only|still|then|now|first|instead|again|either|never|no)$/.test(m[1])) return null;
  if (/ly$/.test(m[1]) && !/^(?:apply|supply|comply|rely|reply|multiply|imply)$/.test(m[1])) return null;
  if (/(?:ed|ing|s)$/.test(m[1]) && !/(?:ss|us)$/.test(m[1])) return null;
  return `This law ${presentTense(m[1])}${m[2]}`;
}

/**
 * A plain-language headline and deck from a reviewed overview. The overview starts with the bill's identifier
 * ("HB 1051 would raise the Texas minimum wage."); the headline puts the change first and names the measure instead
 * ("This bill would raise the Texas minimum wage"; for a bill that became law, "This law raises …" where that is a
 * safe rewrite). When the first sentence only says what kind of measure it is ("HJR 35 proposes a change to the Texas
 * Constitution."), the second sentence, which says what it would do, leads. The deck is the rest of the overview,
 * unchanged.
 */
export function headlineOf(overview: string, billType: string, status?: string): { headline: string; deck: string } {
  const all = sentences(overview);
  if (all.length === 0) return { headline: overview.trim(), deck: "" };
  const noun = /JR$/.test(billType) ? "This proposed amendment" : /R$/.test(billType) ? "This resolution" : "This bill";
  let lead = all[0];
  let rest = all.slice(1);
  const stripped = lead.replace(IDENTIFIER, "");
  if ((words(stripped) < 9 || STRUCTURAL.test(stripped)) && rest.length > 0 && PRONOUN.test(rest[0])) {
    lead = rest[0].replace(PRONOUN, "");
    rest = [stripped.charAt(0).toUpperCase() + stripped.slice(1), ...rest.slice(1)];
  } else if (IDENTIFIER.test(lead)) {
    lead = stripped;
  } else {
    // The overview doesn't open with the identifier: keep its first sentence as written.
    return { headline: lead.replace(/\.$/, ""), deck: rest.join(" ") };
  }
  const predicate = `${lead.charAt(0).toLowerCase()}${lead.slice(1)}`;
  const enacted = (status === "signed" || status === "became_law_without_signature") && !/R$/.test(billType);
  let headline = (enacted && asLaw(predicate)) || `${noun} ${predicate}`;
  // A very long sentence keeps only its main clause, up to a colon or dash; the full sentence is in the deck.
  if (headline.length > 150) {
    const cut = headline.search(/:\s|\s—\s|;\s/);
    if (cut > 50) {
      rest = [lead, ...rest];
      headline = headline.slice(0, cut);
    }
  }
  return { headline: headline.replace(/\.$/, ""), deck: rest.join(" ") };
}

/* ---- Status ------------------------------------------------------------------------------------------------- */

export type Standing = "proposal" | "law" | "stopped";

export function standingOf(bill: Pick<EligibleBill, "status" | "bill_type">): Standing {
  const s = legalStanding(bill.status, bill.bill_type);
  return s === "enacted" ? "law" : s === "not_enacted" ? "stopped" : "proposal";
}

/* ---- Matching ----------------------------------------------------------------------------------------------- */

export type EditionMatch = {
  bill: EligibleBill;
  /** One entry per chosen choice the bill has evidence for, strongest first. */
  evidence: Evidence[];
  strength: number;
};

/** Bills with cited evidence for any of the chosen ids, strongest evidence first, then the latest official date. */
export function matchChoices(bills: EligibleBill[], ids: string[]): EditionMatch[] {
  const chosen = ids.map((id) => CHOICES.get(id)).filter((c): c is Choice => Boolean(c));
  if (chosen.length === 0) return [];
  const out: EditionMatch[] = [];
  for (const bill of bills) {
    const evidence = chosen
      .map((c) => evidenceFor(c, bill.analysis))
      .filter((e): e is Evidence => e !== null)
      .sort((a, b) => a.strength - b.strength);
    if (evidence.length > 0) out.push({ bill, evidence, strength: evidence[0].strength });
  }
  return out.sort(byStrengthThenDate);
}

const latest = (b: EligibleBill) => b.last_action_date ?? b.filed_date ?? "";

function byStrengthThenDate(a: EditionMatch, b: EditionMatch) {
  return (
    a.strength - b.strength ||
    b.evidence.length - a.evidence.length ||
    latest(b.bill).localeCompare(latest(a.bill)) ||
    a.bill.bill_number - b.bill.bill_number
  );
}

/* ---- The public edition ------------------------------------------------------------------------------------- */

// Everyday themes, in the order the front page covers them. Each is a set of front-page choices; a bill belongs to a
// theme when its reviewed analysis has evidence for one of them.
export const THEMES: { id: string; label: string; noun: string; choices: string[] }[] = [
  { id: "home", label: "Home and property", noun: "homeowners, renters and property owners", choices: ["homeowner", "renter", "unhoused"] },
  { id: "school", label: "Schools and students", noun: "students and families in Texas schools and colleges", choices: ["k12", "college"] },
  { id: "work", label: "Work and pay", noun: "workers, job seekers and employers", choices: ["employed", "job_seeker", "small_business"] },
  { id: "health", label: "Health care", noun: "patients, people with disabilities and health care coverage", choices: ["medicaid", "medicare", "private_insurance", "uninsured", "disability", "mental_health"] },
  { id: "family", label: "Families and caregivers", noun: "parents, children and caregivers", choices: ["parent", "expecting", "caregiver"] },
  { id: "costs", label: "Everyday costs", noun: "utility bills, prices and taxes", choices: ["utility_bills", "consumer", "taxes", "limited_income"] },
  { id: "later", label: "Retirement", noun: "retirees, pension members and older Texans", choices: ["retired", "older"] },
];

const LEVEL_WEIGHT = { direct: 3, conditional: 2, indirect: 1 } as const;

/**
 * How broadly a bill's reviewed analysis says it could reach people: the documented impacts on distinct groups
 * (direct counts most) and the named groups with cited effects. Party, sponsor, popularity and controversy are never
 * inputs. A recent official action breaks ties.
 */
export function breadth(bill: EligibleBill): number {
  const seen = new Map<string, number>();
  for (const i of bill.analysis.impacts) seen.set(i.population, Math.max(seen.get(i.population) ?? 0, LEVEL_WEIGHT[i.level]));
  const impacts = [...seen.values()].reduce((a, b) => a + b, 0);
  const named = Math.min(bill.analysis.affected.length, 8) * 0.5;
  return impacts + named;
}

export type Theme = { id: string; label: string; noun: string; total: number; matches: EditionMatch[] };

export function themesOf(bills: EligibleBill[]): Theme[] {
  return THEMES.map((t) => {
    const matches = matchChoices(bills, t.choices).sort(
      (a, b) => a.strength - b.strength || breadth(b.bill) - breadth(a.bill),
    );
    return { ...t, total: matches.length, matches };
  });
}

/**
 * Stories for the public edition: the broadest bill in each everyday theme first, so no single topic fills the page,
 * then the broadest remaining bills.
 */
export function publicStories(bills: EligibleBill[], count: number, exclude = new Set<string>()): EligibleBill[] {
  const key = (b: EligibleBill) => `${b.session_id}-${b.identifier}`;
  const pool = bills.filter((b) => standingOf(b) !== "stopped" && !exclude.has(key(b)));
  const picked: EligibleBill[] = [];
  const taken = new Set<string>();
  for (const theme of themesOf(pool)) {
    const best = theme.matches
      .map((m) => m.bill)
      .filter((b) => !taken.has(key(b)))
      .sort((a, b) => breadth(b) - breadth(a))[0];
    if (best && picked.length < count) {
      picked.push(best);
      taken.add(key(best));
    }
  }
  for (const b of [...pool].sort((a, b) => breadth(b) - breadth(a))) {
    if (picked.length >= count) break;
    if (!taken.has(key(b))) {
      picked.push(b);
      taken.add(key(b));
    }
  }
  // The lead is the broadest of the picks whose headline is short enough to set at display size.
  picked.sort((a, b) => breadth(b) - breadth(a));
  const lead = picked.findIndex((b) => b.analysis.headline.length <= 110);
  if (lead > 0) picked.unshift(...picked.splice(lead, 1));
  return picked;
}

/* ---- Dates -------------------------------------------------------------------------------------------------- */

export const RECENT_DAYS = 14;

const dayOf = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).getTime();
export const daysSince = (iso: string, now: Date) => (now.getTime() - dayOf(iso)) / 86_400_000;

/** Filed in the last RECENT_DAYS days, newest first (the official "Filed" action date). */
export function newProposals<T extends { bill: EligibleBill }>(items: T[], now: Date, days = RECENT_DAYS): T[] {
  return items
    .filter((m) => m.bill.filed_date !== null && daysSince(m.bill.filed_date, now) <= days)
    .sort((a, b) => (b.bill.filed_date ?? "").localeCompare(a.bill.filed_date ?? ""));
}

/**
 * Official developments after a date, newest first: bills filed after it, or with an official action after it.
 * Dates are the official record's; the comparison is by calendar day, so nothing from the day of the last visit
 * repeats.
 */
export function developmentsSince(matches: EditionMatch[], since: string): { match: EditionMatch; kind: "filed" | "action" }[] {
  const day = since.slice(0, 10);
  const out: { match: EditionMatch; kind: "filed" | "action" }[] = [];
  for (const m of matches) {
    const { filed_date, last_action_date } = m.bill;
    if (filed_date && filed_date > day) out.push({ match: m, kind: "filed" });
    else if (last_action_date && last_action_date > day && (!filed_date || last_action_date > filed_date))
      out.push({ match: m, kind: "action" });
  }
  // Newest development first.
  const when = (d: (typeof out)[number]) => (d.kind === "filed" ? d.match.bill.filed_date : d.match.bill.last_action_date) ?? "";
  return out.sort((a, b) => when(b).localeCompare(when(a)));
}

/** The first date a summary's effective-date statement gives, as written ("September 1, 2027"). */
export function firstDate(text: string | null): string | null {
  const m = text?.match(
    /\b(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4}\b/,
  );
  return m ? m[0] : null;
}

/**
 * The date a summary's effective-date statement gives, and what it is: the day a proposal would take effect, or
 * the election at which a proposed constitutional amendment would go to voters. Null when no date is stated.
 */
export function keyDate(text: string | null): { kind: "effective" | "election"; date: string } | null {
  const date = firstDate(text);
  if (!date || !text) return null;
  const before = text.slice(0, text.indexOf(date));
  const kind = /\b(voters?|election|ballot)\b/i.test(before.split(/[.;]/).at(-1) ?? "") ? "election" : "effective";
  return { kind, date };
}

/** Facet a choice id belongs to, for grouping a visitor's matches into "your life" sections. */
export const facetOf = (id: string) => FACETS.find((f) => f.choices.some((c) => c.id === id));
