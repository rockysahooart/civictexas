// What a visitor can choose on the front page, and the evidence that ties a bill to each choice. Pure and
// client-safe: matching runs in the visitor's browser, so their choices never leave it.
//
// A bill matches a choice only through its reviewed, cited summary, in one of two ways:
//   - classified: the summary classifies an impact on a taxonomy group the choice covers;
//   - named: the summary names an affected group, with a cited effect, whose name the choice's patterns recognize
//     (preferences.json). An occupation inherits its industry's patterns: a bill that names "health care providers"
//     is evidence for a nurse, and the page says which group it named.
// Official subjects never make a match. They only point to bills that are possibly related and not yet analyzed.
import prefs from "./preferences.json";
import type { ImpactAnalysis, ImpactLevel } from "./eligibility";
import { POPULATION_BY_ID } from "./index";

export type ChoiceKind = "life" | "work";

export type Choice = {
  /** "renter", "healthcare", or "healthcare.nurse" for an occupation. */
  id: string;
  kind: ChoiceKind;
  label: string;
  /** Completes "As someone who …"; for an identity choice, the characteristic itself ("religion or belief"). */
  phrase: string;
  /** The facet (life) or industry (work) it belongs to. */
  group: string;
  groupLabel: string;
  /** For an occupation, its industry's id. */
  parent: string | null;
  /** Taxonomy lens whose official subjects identify possibly related bills. */
  lens: string | null;
  populations: string[];
  include: RegExp[];
  exclude: RegExp[];
  /** An occupation's own name patterns, without its industry's: tells "names nurses" from "names hospitals". */
  own: RegExp[];
};

type RawOption = {
  id: string;
  label: string;
  phrase: string;
  lens?: string | null;
  populations?: string[];
  named: string[];
  exclude: string[];
};
type RawIndustry = RawOption & { occupations: RawOption[] };

const rx = (list: string[]) => list.map((p) => new RegExp(p, "i"));

export const FACETS: { id: string; label: string; choices: Choice[] }[] = (
  prefs.facets as { id: string; label: string; options: RawOption[] }[]
).map((f) => ({
  id: f.id,
  label: f.label,
  choices: f.options.map((o) => ({
    id: o.id,
    kind: "life" as const,
    label: o.label,
    phrase: o.phrase,
    group: f.id,
    groupLabel: f.label,
    parent: null,
    lens: o.lens ?? null,
    populations: o.populations ?? [],
    include: rx(o.named),
    exclude: rx(o.exclude),
    own: rx(o.named),
  })),
}));

export const INDUSTRIES: { choice: Choice; occupations: Choice[] }[] = (prefs.industries as RawIndustry[]).map((ind) => {
  const occupations: Choice[] = ind.occupations.map((oc) => ({
    id: `${ind.id}.${oc.id}`,
    kind: "work" as const,
    label: oc.label,
    phrase: oc.phrase,
    group: ind.id,
    groupLabel: ind.label,
    parent: ind.id,
    lens: ind.lens ?? null,
    // An occupation is part of its industry: the industry's classified groups and names apply to it too.
    populations: ind.populations ?? [],
    include: rx([...oc.named, ...ind.named]),
    exclude: rx([...oc.exclude, ...ind.exclude]),
    own: rx(oc.named),
  }));
  return {
    choice: {
      id: ind.id,
      kind: "work" as const,
      label: ind.label,
      phrase: ind.phrase,
      group: ind.id,
      groupLabel: ind.label,
      parent: null,
      lens: ind.lens ?? null,
      populations: ind.populations ?? [],
      include: rx([...ind.named, ...ind.occupations.flatMap((o) => o.named)]),
      exclude: rx(ind.exclude),
      own: rx([...ind.named, ...ind.occupations.flatMap((o) => o.named)]),
    },
    occupations,
  };
});

export const CHOICES = new Map<string, Choice>([
  ...FACETS.flatMap((f) => f.choices.map((c) => [c.id, c] as const)),
  ...INDUSTRIES.flatMap((i) => [i.choice, ...i.occupations].map((c) => [c.id, c] as const)),
]);

type Impact = ImpactAnalysis["impacts"][number];
type Affected = ImpactAnalysis["affected"][number];

/** Why one bill matters for one choice: the classified impacts and the named groups, each cited. */
export type Evidence = { choice: Choice; impacts: Impact[]; groups: Affected[]; strength: number };

const LEVEL_RANK: Record<ImpactLevel, number> = { direct: 0, conditional: 1, indirect: 2 };

/** Whether a named group's name is recognized by the choice. */
export const namesChoice = (choice: Choice, group: string) =>
  choice.include.some((r) => r.test(group)) && !choice.exclude.some((r) => r.test(group));

export function evidenceFor(choice: Choice, analysis: ImpactAnalysis): Evidence | null {
  const impacts = analysis.impacts
    .filter((i) => choice.populations.includes(i.population))
    .sort((a, b) => LEVEL_RANK[a.level] - LEVEL_RANK[b.level]);
  const groups = analysis.affected.filter((g) => namesChoice(choice, g.group));
  if (impacts.length === 0 && groups.length === 0) return null;
  // Lower is stronger: a direct classified impact, then a group the bill itself names, then the rest.
  const strength = Math.min(
    impacts.length > 0 ? LEVEL_RANK[impacts[0].level] : 9,
    groups.some((g) => g.basis === "stated") ? 0.5 : groups.length > 0 ? 2.5 : 9,
  );
  return { choice, impacts, groups, strength };
}

/** The sentence a bill's strongest evidence gives for a choice, in the summary's own words. */
export function reasonText(e: Evidence): {
  source: "classified" | "named";
  label: string;
  text: string;
  condition: string | null;
  sections: string[];
} {
  const impact = e.impacts[0];
  const group = e.groups.find((g) => g.basis === "stated") ?? e.groups[0];
  // A direct classified impact is the strongest statement; otherwise a group the bill itself names comes first.
  if (impact && (!group || impact.level === "direct" || group.basis !== "stated")) {
    const label = POPULATION_BY_ID.get(impact.population)?.label ?? impact.population;
    return { source: "classified", label, text: impact.explanation, condition: impact.condition, sections: impact.sections };
  }
  return { source: "named", label: group.group, text: group.effect, condition: null, sections: group.sections };
}

/** Keep only ids that exist, so a stale or tampered stored value can never select something unknown. */
export const knownChoices = (ids: unknown): string[] =>
  Array.isArray(ids) ? [...new Set(ids.filter((x): x is string => typeof x === "string" && CHOICES.has(x)))] : [];

/** Identity choices (race and ethnicity, sex, gender identity, religion) name a characteristic, never the reader's. */
export const isIdentityChoice = (c: Choice) => c.kind === "life" && c.group === "identity";

/**
 * How a reason is introduced: "As someone who rents", or "On religion or belief" for an identity choice, which never
 * says who the reader is. `mid` for the middle of a sentence ("as someone who rents", "on religion or belief").
 */
export function reasonLead(c: Choice, mid = false): string {
  const lead = isIdentityChoice(c) ? `On ${c.phrase}` : `As someone who ${c.phrase}`;
  return mid ? lead[0].toLowerCase() + lead.slice(1) : lead;
}

/** "rents, is raising children and works in education". */
export function describeChoices(ids: string[]): string {
  const phrases = ids.map((id) => CHOICES.get(id)?.phrase).filter((p): p is string => Boolean(p));
  if (phrases.length <= 1) return phrases[0] ?? "";
  return `${phrases.slice(0, -1).join(", ")} and ${phrases.at(-1)}`;
}
