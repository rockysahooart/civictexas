// Personal circumstances and professions: two views ("lenses") over the same legislative records and the same
// impact taxonomy. The front page matches bills to a reader's choices in choices.ts; lenses here count coverage and
// find bills that are possibly related by official subject. Client-safe and pure.
import taxonomy from "./taxonomy.json";
import type { AwaitingReason, ImpactAnalysis, PublishedAnalysis } from "./eligibility";
import { entryMatches, type IndexedBill } from "./index";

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

/** The reviewed impacts that tie a qualifying bill to a lens: those on the lens's taxonomy groups. */
export function lensImpacts(lens: Lens, analysis: ImpactAnalysis) {
  return analysis.impacts.filter((i) => lens.populations.includes(i.population));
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
  analysis: PublishedAnalysis | null;
};

export type EligibleBill = BriefingBill & { eligible: true; analysis: PublishedAnalysis };
export const isEligible = (b: BriefingBill): b is EligibleBill => b.eligible && b.analysis !== null;

/**
 * Bills without a complete analysis that relate to any of the given taxonomy lenses by official subject, newest
 * first. "Possibly related" only: an official subject says what a bill is about, not who it affects or how.
 */
export function possiblyRelated(
  bills: BriefingBill[],
  subjectTable: string[],
  refs: { kind: LensKind; id: string }[],
): BriefingBill[] {
  const lenses = refs.map((r) => LENS_BY_ID[r.kind].get(r.id)).filter((l): l is Lens => Boolean(l));
  if (lenses.length === 0) return [];
  return bills.filter((bill) => {
    if (bill.eligible) return false;
    const subjects = bill.subject_ids.map((i) => subjectTable[i]).filter(Boolean);
    return lenses.some((l) => relatedBySubject(l, subjects));
  });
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
