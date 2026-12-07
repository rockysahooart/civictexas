// Legislative impact taxonomy and matching. Client-safe: the directory filters run entirely in the browser, so the
// groups a visitor selects never reach the server, the address bar, analytics or logs.
import taxonomy from "./taxonomy.json";

export type LevelId = "direct" | "conditional" | "indirect" | "general" | "undetermined";
export type Population = {
  id: string;
  category: string;
  label: string;
  subjects: string[];
  related: string[];
  sensitive?: boolean;
  incomeBased?: boolean;
};
export type Category = { id: string; label: string };
export type Level = { id: LevelId; label: string; description: string };

export const LEVELS = taxonomy.levels as Level[];
export const CATEGORIES = taxonomy.categories as Category[];
export const POPULATIONS = taxonomy.populations as Population[];
export const POPULATION_BY_ID = new Map(POPULATIONS.map((p) => [p.id, p]));
export const LEVEL_BY_ID = new Map(LEVELS.map((l) => [l.id, l]));
/** Strongest first: used to order results and to pick the clearest reason. */
export const LEVEL_ORDER: LevelId[] = ["direct", "conditional", "indirect", "general", "undetermined"];

/** How one bill relates to one group. */
export type Evidence =
  | {
      /** From a reviewed summary that quotes the bill text. */
      source: "reviewed";
      level: Exclude<LevelId, "undetermined">;
      explanation: string;
      condition: string | null;
    }
  | {
      /** From the bill's official subject terms only. */
      source: "subject";
      level: "undetermined";
      /** "named": the subject names the group; "related": it is about a program that serves the group. */
      strength: "named" | "related";
      subject: string;
    };

export type IndexedBill = {
  session_id: string;
  bill_type: string;
  bill_number: number;
  identifier: string;
  chamber: string;
  caption: string;
  status: string;
  filed_date: string | null;
  /** Whether a reviewed summary exists, so "not yet classified" can be told apart from "doesn't apply". */
  reviewed: boolean;
  evidence: Record<string, Evidence>;
};

export type ImpactIndex = {
  generated_at: string;
  taxonomy_version: string;
  bills: IndexedBill[];
};

const CODE = /\(([A-Z0-9]{5})\)\s*$/;

/** Whether an official subject matches a taxonomy entry: a subject code, or a name prefix after ^. */
export function entryMatches(entry: string, subject: string) {
  if (entry.startsWith("^")) return subject.startsWith(entry.slice(1));
  return CODE.exec(subject)?.[1] === entry;
}

export const subjectName = (s: string) => s.replace(/\s*\([A-Z0-9]{5}\)$/, "");

export type ReviewedImpact = { population: string; applicability: string; explanation: string; condition?: string | null };

const REVIEWED_LEVELS = new Set(["direct", "conditional", "indirect", "general"]);

/**
 * All the evidence for one bill: its official subjects, replaced for each group a reviewed summary classifies by
 * that classification. Used by the public index and the bill page, so both say the same thing.
 */
export function billEvidence(subjects: string[], impacts: ReviewedImpact[] | null | undefined): Record<string, Evidence> {
  const evidence = subjectEvidence(subjects);
  for (const i of impacts ?? []) {
    if (!POPULATION_BY_ID.has(i.population) || !REVIEWED_LEVELS.has(i.applicability)) continue;
    evidence[i.population] = {
      source: "reviewed",
      level: i.applicability as Exclude<LevelId, "undetermined">,
      explanation: i.explanation,
      condition: i.condition ?? null,
    };
  }
  return evidence;
}

/** Groups a bill relates to by its official subjects alone. Mirrors summarization/civictexas_summarize/impact.py. */
export function subjectEvidence(subjects: string[]): Record<string, Evidence> {
  const out: Record<string, Evidence> = {};
  for (const p of POPULATIONS) {
    const named = subjects.find((s) => p.subjects.some((e) => entryMatches(e, s)));
    const related = named ? undefined : subjects.find((s) => p.related.some((e) => entryMatches(e, s)));
    const subject = named ?? related;
    if (subject)
      out[p.id] = { source: "subject", level: "undetermined", strength: named ? "named" : "related", subject };
  }
  return out;
}

export type Selection = {
  populations: string[];
  mode: "any" | "all";
  levels: LevelId[];
};

export type Match = {
  bill: IndexedBill;
  /** One entry per selected group the bill matches, strongest first. */
  reasons: { population: Population; evidence: Evidence }[];
  strongest: LevelId;
};

export function matchBills(bills: IndexedBill[], selection: Selection): Match[] {
  if (selection.populations.length === 0) return [];
  const levels = new Set(selection.levels);
  const out: Match[] = [];
  for (const bill of bills) {
    const reasons: Match["reasons"] = [];
    for (const pid of selection.populations) {
      const evidence = bill.evidence[pid];
      const population = POPULATION_BY_ID.get(pid);
      if (evidence && population && levels.has(evidence.level)) reasons.push({ population, evidence });
    }
    const ok = selection.mode === "all" ? reasons.length === selection.populations.length : reasons.length > 0;
    if (!ok) continue;
    reasons.sort((a, b) => LEVEL_ORDER.indexOf(a.evidence.level) - LEVEL_ORDER.indexOf(b.evidence.level));
    out.push({ bill, reasons, strongest: reasons[0].evidence.level });
  }
  // Reviewed classifications first, strongest first, then more groups matched, then newest filing.
  return out.sort(
    (a, b) =>
      LEVEL_ORDER.indexOf(a.strongest) - LEVEL_ORDER.indexOf(b.strongest) ||
      b.reasons.length - a.reasons.length ||
      (b.bill.filed_date ?? "").localeCompare(a.bill.filed_date ?? "") ||
      b.bill.bill_number - a.bill.bill_number,
  );
}

const lower = (label: string) => label.charAt(0).toLowerCase() + label.slice(1);

/** Why a bill matches one group, in plain words. */
export function explainMatch(population: Population, evidence: Evidence): string {
  if (evidence.source === "reviewed") {
    const prefix = {
      direct: "Applies directly.",
      conditional: "Applies only in some cases.",
      indirect: "Applies indirectly.",
      general: "Applies to everyone it covers.",
    }[evidence.level];
    return `${prefix} ${evidence.explanation}`;
  }
  const name = subjectName(evidence.subject);
  return evidence.strength === "named"
    ? `The Legislature filed this bill under “${name}.” That subject is about ${lower(population.label)}. We have not yet checked how the bill’s text applies to them.`
    : `The Legislature filed this bill under “${name}.” That subject covers programs that serve ${lower(population.label)}. We have not yet checked how the bill’s text applies to them.`;
}

/** Counts that keep "not yet classified" apart from "no relevant bills". */
export function coverageOf(matches: Match[]) {
  const reviewed = matches.filter((m) => m.strongest !== "undetermined").length;
  return { reviewed, unclassified: matches.length - reviewed };
}
