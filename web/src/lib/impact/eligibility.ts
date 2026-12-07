// Which bills may appear in a personalized briefing. One rule, shared by the public index (both briefings and the
// overview), the bill page and the "Awaiting impact analysis" page, so no surface can promote a bill another
// would hold back. Pure and client-safe.
//
// A bill qualifies only when its published, reviewed summary — written from the bill's current text — gives:
//   1. a plain-language summary;
//   2. why it matters: how the bill would change things for a specific group, citing the bill text — either a
//      classified impact (direct, conditional or indirect, with an explanation) or a named group's cited effect;
//   3. who could be affected: at least one named group with how it is affected, citing the bill text;
//   4. supporting evidence: the citations above;
//   5. its current legislative status.
// Nothing here is inferred from official subjects, keywords or a reader's choices. A bill becomes eligible as soon
// as a summary that meets the rule is approved, and stops being eligible when the Legislature publishes a new
// version of its text, until a summary of that version is approved.
import { POPULATION_BY_ID } from "./index";

type Citation = { section?: string | null; quote?: string | null };

/** The impact fields of a reviewed summary's content, as stored (see summarization/civictexas_summarize). */
export type SummaryImpactContent = {
  overview?: { text?: string | null } | null;
  population_impacts?: {
    population: string;
    applicability: string;
    pathway?: string | null;
    explanation: string;
    condition?: string | null;
    citations?: Citation[] | null;
  }[];
  affected_groups?: {
    group: string;
    effect: string;
    basis?: "stated" | "inferred" | string;
    citations?: Citation[] | null;
  }[];
  exceptions_and_conditions?: { text: string; citations?: Citation[] | null }[];
};

export type ImpactLevel = "direct" | "conditional" | "indirect";
const LEVELS = new Set<string>(["direct", "conditional", "indirect"]);

/** What a briefing shows for a qualifying bill. Only cited, reviewed statements; quotes stay on the bill page. */
export type ImpactAnalysis = {
  overview: string;
  impacts: {
    population: string;
    level: ImpactLevel;
    /** How the impact reaches the group (taxonomy "pathways"); null for summaries written before prompt v3.2. */
    pathway: string | null;
    explanation: string;
    condition: string | null;
    sections: string[];
  }[];
  affected: { group: string; effect: string; basis: "stated" | "inferred"; sections: string[] }[];
  exceptions: { text: string; sections: string[] }[];
  /** How many exceptions the summary lists in all; a briefing sends only the first few. */
  exceptions_total: number;
};

/** What the public index sends for a qualifying bill: the analysis, plus a headline and deck derived from its
 * reviewed overview (edition.ts headlineOf) and the summary's own statement of when it would take effect. */
export type PublishedAnalysis = ImpactAnalysis & { headline: string; deck: string; effective: string | null };

export type Criterion = "summary" | "why" | "who" | "evidence" | "status" | "current";
export const CRITERIA: { id: Criterion; label: string }[] = [
  { id: "summary", label: "A plain-language summary" },
  { id: "why", label: "How it would change things for a specific group" },
  { id: "who", label: "Who it’s relevant to, and what it would mean" },
  { id: "evidence", label: "Citations to the bill text" },
  { id: "status", label: "Current legislative status" },
  { id: "current", label: "Written from the current text" },
];

/** Why a bill is waiting, in the order a reader would care. */
export type AwaitingReason = "no_summary" | "outdated" | "incomplete";
export const AWAITING_REASONS: { id: AwaitingReason; label: string; text: string }[] = [
  {
    id: "no_summary",
    label: "No summary yet",
    text: "The bill has its official record and text, but we haven’t written and approved a plain-language summary.",
  },
  {
    id: "outdated",
    label: "Text changed since its summary",
    text: "The Legislature published a newer version of the text. The summary describes an earlier version.",
  },
  {
    id: "incomplete",
    label: "Analysis not finished",
    text: "The summary doesn’t yet name a specific group with a cited explanation of how the bill would affect it.",
  },
];

export type Eligibility =
  | { eligible: true; analysis: ImpactAnalysis }
  | { eligible: false; reason: AwaitingReason; missing: Criterion[] };

const MIN_OVERVIEW = 60;
const MIN_EXPLANATION = 40;
const MIN_EFFECT = 30;

const sectionsOf = (citations: Citation[] | null | undefined) => [
  ...new Set(
    (citations ?? [])
      .filter((c) => (c.quote ?? "").trim().length > 0 || (c.section ?? "").trim().length > 0)
      .map((c) => (c.section ?? "").trim().slice(0, 60) || "Bill text"),
  ),
];
const cited = (citations: Citation[] | null | undefined) => sectionsOf(citations).length > 0;

/**
 * Decide whether a bill qualifies for personalized discovery.
 * @param content the newest approved summary's content, or null if none is published
 * @param summaryCurrent whether that summary was written from the bill's newest version
 */
export function assessEligibility({
  content,
  summaryCurrent,
  status,
}: {
  content: SummaryImpactContent | null;
  summaryCurrent: boolean;
  status: string | null;
}): Eligibility {
  if (!content) return { eligible: false, reason: "no_summary", missing: ["summary", "why", "who", "evidence"] };

  const overview = (content.overview?.text ?? "").trim();
  const rawImpacts = content.population_impacts;
  const impacts = (rawImpacts ?? [])
    .filter(
      (i) =>
        POPULATION_BY_ID.has(i.population) &&
        LEVELS.has(i.applicability) &&
        (i.explanation ?? "").trim().length >= MIN_EXPLANATION &&
        cited(i.citations),
    )
    .map((i) => ({
      population: i.population,
      level: i.applicability as ImpactLevel,
      pathway: i.pathway ?? null,
      explanation: i.explanation.trim(),
      condition: i.condition?.trim() || null,
      sections: sectionsOf(i.citations),
    }));
  const affected = (content.affected_groups ?? [])
    .filter((g) => (g.group ?? "").trim().length > 0 && (g.effect ?? "").trim().length >= MIN_EFFECT && cited(g.citations))
    .map((g) => ({
      group: g.group.trim(),
      effect: g.effect.trim(),
      basis: (g.basis === "inferred" ? "inferred" : "stated") as "stated" | "inferred",
      sections: sectionsOf(g.citations),
    }));
  const exceptions = (content.exceptions_and_conditions ?? [])
    .filter((e) => (e.text ?? "").trim().length > 0)
    .map((e) => ({ text: e.text.trim(), sections: sectionsOf(e.citations) }));

  const missing: Criterion[] = [];
  if (overview.length < MIN_OVERVIEW) missing.push("summary");
  // A named group's cited effect says why the bill matters to that group as well as a classification does.
  if (impacts.length === 0 && affected.length === 0) missing.push("why");
  if (affected.length === 0) missing.push("who");
  if (impacts.length === 0 && affected.length === 0) missing.push("evidence");
  if (!status) missing.push("status");
  if (!summaryCurrent) missing.push("current");

  if (missing.length === 0)
    return { eligible: true, analysis: { overview, impacts, affected, exceptions, exceptions_total: exceptions.length } };
  // A summary without a classification still qualifies through the groups it names, so only these two remain.
  const reason: AwaitingReason = !summaryCurrent ? "outdated" : "incomplete";
  return { eligible: false, reason, missing };
}
