// Personal circumstances and professions: two views ("lenses") over the same legislative records and the same
// impact taxonomy. Client-safe and pure, so briefings are built in the visitor's browser and the circumstances or
// professions they choose never leave it.
import taxonomy from "./taxonomy.json";
import type { AwaitingReason, ImpactAnalysis, ImpactLevel } from "./eligibility";
import { LEVEL_ORDER, POPULATION_BY_ID, entryMatches, type IndexedBill, type LevelId } from "./index";
import { legalStanding } from "../help/status-guidance";

export type LensKind = "circumstances" | "professions";
export type Lens = {
  id: string;
  label: string;
  description: string;
  /** Taxonomy groups whose reviewed classifications carry over to this lens. */
  populations: string[];
  /** Official subject codes that name the topic. */
  subjects: string[];
  /** Official subject codes for programs or institutions that serve it. */
  related: string[];
};
export type Implication = { id: string; label: string; description: string; subjects: string[] };

export const CIRCUMSTANCES = taxonomy.lenses.circumstances as Lens[];
export const PROFESSIONS = taxonomy.lenses.professions as Lens[];
export const IMPLICATIONS = taxonomy.lenses.implications as Implication[];
export const LENSES: Record<LensKind, Lens[]> = { circumstances: CIRCUMSTANCES, professions: PROFESSIONS };
export const LENS_BY_ID: Record<LensKind, Map<string, Lens>> = {
  circumstances: new Map(CIRCUMSTANCES.map((l) => [l.id, l])),
  professions: new Map(PROFESSIONS.map((l) => [l.id, l])),
};

const rank = (level: LevelId) => LEVEL_ORDER.indexOf(level);
const lower = (label: string) => label.charAt(0).toLowerCase() + label.slice(1);

/** One classified impact from a reviewed summary, as a briefing shows it. */
export type Impact = ImpactAnalysis["impacts"][number];

/**
 * The reviewed impacts that tie a qualifying bill to a lens, strongest first: those on the lens's taxonomy groups.
 * Official subjects never place a bill in a briefing; they only organize a professional briefing (implicationsOf).
 */
export function lensImpacts(lens: Lens, analysis: ImpactAnalysis): Impact[] {
  return analysis.impacts
    .filter((i) => lens.populations.includes(i.population))
    .sort((a, b) => rank(a.level) - rank(b.level));
}

export const LEVEL_WORDS: Record<ImpactLevel, { label: string; lead: string }> = {
  direct: { label: "Direct", lead: "Directly affects" },
  conditional: { label: "Conditional", lead: "Affects, in some cases," },
  indirect: { label: "Indirect", lead: "Indirectly affects" },
};

/** "Directly affects renters. <the reviewed explanation>" */
export function explainImpact(impact: Impact): string {
  const group = POPULATION_BY_ID.get(impact.population)?.label ?? impact.population;
  return `${LEVEL_WORDS[impact.level].lead} ${lower(group)}. ${impact.explanation}`;
}

/**
 * The professional implications of a bill, used only to organize bills that already qualify: each needs an
 * official subject of its own on the bill. "Professional responsibilities" has no subject definition, so it never
 * appears here.
 */
export function implicationsOf(subjects: string[]): { implication: Implication; subject: string }[] {
  const out: { implication: Implication; subject: string }[] = [];
  for (const implication of IMPLICATIONS) {
    const subject = subjects.find((s) => implication.subjects.some((e) => entryMatches(e, s)));
    if (subject) out.push({ implication, subject });
  }
  return out;
}

/** Whether a bill is filed under a subject the lens names or that serves it. Used only to count what is waiting. */
function relatedBySubject(lens: Lens, subjects: string[]) {
  return subjects.some((s) => lens.subjects.some((e) => entryMatches(e, s)) || lens.related.some((e) => entryMatches(e, s)));
}

/* ---- Briefings --------------------------------------------------------------------------------------------- */

/** A bill in the public index with what a briefing needs. Everything here is public legislative data. */
export type BriefingBill = IndexedBill & {
  /** Official subjects, as indexes into ImpactIndex.subjects. */
  subject_ids: number[];
  last_action_date: string | null;
  last_action_text: string | null;
  last_synced_at: string | null;
  /** Null when it is the Legislature's standard address for the bill: use billSourceUrl(). */
  official_url: string | null;
  /** Whether it meets the shared eligibility rule (eligibility.ts) for personalized discovery. */
  eligible: boolean;
  /** Why it is waiting, when it is not eligible. */
  awaiting: AwaitingReason | null;
  /** The reviewed analysis a briefing shows. Present only when eligible. */
  analysis: ImpactAnalysis | null;
};

export type EligibleBill = BriefingBill & { eligible: true; analysis: ImpactAnalysis };
export const isEligible = (b: BriefingBill): b is EligibleBill => b.eligible && b.analysis !== null;

export type BriefingMatch = {
  bill: EligibleBill;
  subjects: string[];
  reasons: { lens: Lens; impacts: Impact[] }[];
  strongest: ImpactLevel;
};

/** Qualifying bills with a reviewed impact on a group within any chosen lens. Nothing else is matched. */
export function matchLenses(
  bills: BriefingBill[],
  subjectTable: string[],
  kind: LensKind,
  ids: string[],
): BriefingMatch[] {
  const lenses = ids.map((id) => LENS_BY_ID[kind].get(id)).filter((l): l is Lens => Boolean(l));
  if (lenses.length === 0) return [];
  const out: BriefingMatch[] = [];
  for (const bill of bills) {
    if (!isEligible(bill)) continue;
    const reasons: BriefingMatch["reasons"] = [];
    for (const lens of lenses) {
      const impacts = lensImpacts(lens, bill.analysis);
      if (impacts.length > 0) reasons.push({ lens, impacts });
    }
    if (reasons.length === 0) continue;
    reasons.sort((a, b) => rank(a.impacts[0].level) - rank(b.impacts[0].level));
    const subjects = bill.subject_ids.map((i) => subjectTable[i]).filter(Boolean);
    out.push({ bill, subjects, reasons, strongest: reasons[0].impacts[0].level });
  }
  return out.sort(compareMatches);
}

/**
 * Bills that relate to the chosen lenses by official subject but are not in the briefing because their impact
 * analysis is not complete. Counted, never listed, in a briefing; listed on the Awaiting impact analysis page.
 */
export function awaitingFor(bills: BriefingBill[], subjectTable: string[], kind: LensKind, ids: string[]): number {
  const lenses = ids.map((id) => LENS_BY_ID[kind].get(id)).filter((l): l is Lens => Boolean(l));
  let n = 0;
  for (const bill of bills) {
    if (bill.eligible) continue;
    const subjects = bill.subject_ids.map((i) => subjectTable[i]).filter(Boolean);
    if (lenses.some((l) => relatedBySubject(l, subjects))) n++;
  }
  return n;
}

/** Order by impact strength, then the latest official action, then the bill number. Never by popularity. */
export function compareMatches(a: BriefingMatch, b: BriefingMatch) {
  return (
    rank(a.strongest) - rank(b.strongest) ||
    (b.bill.last_action_date ?? "").localeCompare(a.bill.last_action_date ?? "") ||
    a.bill.session_id.localeCompare(b.bill.session_id) * -1 ||
    a.bill.bill_number - b.bill.bill_number
  );
}

export type BriefingGroupId = "law" | "actions" | "filed" | "other";
export type BriefingGroup = { id: BriefingGroupId; matches: BriefingMatch[] };

/** Days that count as "recent" for official actions and filings. */
export const RECENT_DAYS = 14;

const daysBetween = (from: string, to: Date) =>
  (to.getTime() - new Date(`${from}T12:00:00Z`).getTime()) / 86_400_000;

/**
 * Sort matches into a briefing's groups. Each bill appears once, in the first group that fits: became law, a
 * recent official action after filing, recently filed, and other proposals. Dates come only from the official
 * record.
 */
export function groupBriefing(matches: BriefingMatch[], now: Date): BriefingGroup[] {
  const groups: Record<BriefingGroupId, BriefingMatch[]> = { law: [], actions: [], filed: [], other: [] };
  for (const m of matches) {
    const { bill } = m;
    const acted =
      bill.last_action_date !== null &&
      (bill.filed_date === null || bill.last_action_date > bill.filed_date) &&
      daysBetween(bill.last_action_date, now) <= RECENT_DAYS;
    const filed = bill.filed_date !== null && daysBetween(bill.filed_date, now) <= RECENT_DAYS;
    if (legalStanding(bill.status, bill.bill_type) === "enacted") groups.law.push(m);
    else if (acted) groups.actions.push(m);
    else if (filed) groups.filed.push(m);
    else groups.other.push(m);
  }
  groups.actions.sort((a, b) => (b.bill.last_action_date ?? "").localeCompare(a.bill.last_action_date ?? ""));
  return (Object.keys(groups) as BriefingGroupId[]).map((id) => ({ id, matches: groups[id] }));
}

/** A professional briefing: within each profession, qualifying bills grouped by their first implication. */
export type ProfessionSection = {
  lens: Lens;
  groups: { implication: Implication | null; matches: { match: BriefingMatch; also: Implication[] }[] }[];
  total: number;
};

export function professionSections(matches: BriefingMatch[], ids: string[]): ProfessionSection[] {
  const sections: ProfessionSection[] = [];
  for (const id of ids) {
    const lens = LENS_BY_ID.professions.get(id);
    if (!lens) continue;
    const mine = matches.filter((m) => m.reasons.some((r) => r.lens.id === id));
    const buckets = new Map<string, { match: BriefingMatch; also: Implication[] }[]>();
    for (const match of mine) {
      const found = implicationsOf(match.subjects).map((x) => x.implication);
      const key = found[0]?.id ?? "other";
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key)!.push({ match, also: found.slice(1) });
    }
    const groups: ProfessionSection["groups"] = IMPLICATIONS.filter((i) => buckets.has(i.id)).map((implication) => ({
      implication,
      matches: buckets.get(implication.id)!,
    }));
    if (buckets.has("other")) groups.push({ implication: null, matches: buckets.get("other")! });
    sections.push({ lens, groups, total: mine.length });
  }
  return sections;
}

/** For each lens: how many bills qualify for it, and how many related by subject are awaiting analysis. */
export function lensCounts(bills: BriefingBill[], subjectTable: string[], kind: LensKind) {
  const counts: Record<string, { qualified: number; awaiting: number }> = {};
  for (const lens of LENSES[kind]) counts[lens.id] = { qualified: 0, awaiting: 0 };
  for (const bill of bills) {
    if (isEligible(bill)) {
      for (const lens of LENSES[kind]) if (lensImpacts(lens, bill.analysis).length > 0) counts[lens.id].qualified++;
    } else {
      const subjects = bill.subject_ids.map((i) => subjectTable[i]).filter(Boolean);
      for (const lens of LENSES[kind]) if (relatedBySubject(lens, subjects)) counts[lens.id].awaiting++;
    }
  }
  return counts;
}

/** Whether a lens can produce a briefing at all: it needs at least one taxonomy group the analysis classifies. */
export const lensHasGroups = (lens: Lens) => lens.populations.length > 0;

/** The public index, as /api/impact-index serves it. */
export type BriefingIndex = {
  generated_at: string;
  taxonomy_version: string;
  /** Sessions in the record, with their official start and end dates. */
  sessions: { id: string; name: string; start_date: string | null; end_date: string | null }[];
  /** Every official subject in the index, once; bills refer to them by position. */
  subjects: string[];
  bills: BriefingBill[];
};

/** The Legislature's own page for a bill (Texas Legislature Online), the official source a briefing links. */
export function officialBillUrl(bill: { session_id: string; bill_type: string; bill_number: number }) {
  return `https://capitol.texas.gov/BillLookup/History.aspx?LegSess=${bill.session_id}&Bill=${bill.bill_type}${bill.bill_number}`;
}
export const billSourceUrl = (bill: Pick<BriefingBill, "official_url" | "session_id" | "bill_type" | "bill_number">) => bill.official_url ?? officialBillUrl(bill);
