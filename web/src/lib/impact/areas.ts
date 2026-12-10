// The front page's five areas of personalization, each a short list of broad, plain choices (six to eight), with
// specific jobs and places as optional refinements. A presentation layer only: a broad choice stands for one or more
// of the granular options in choices.ts, which keep their ids, their facet or industry and their matching rules, so
// stored choices, impact classifications and coverage are unchanged. What is stored and matched is always the
// granular ids. Every granular option belongs to exactly one area (areas.test.ts).
import { CHOICES, type Choice } from "./choices";

export type AreaOption = {
  /** A stable key for the broad choice (not stored: the granular ids are). */
  key: string;
  label: string;
  /** The granular options it stands for: ticking it chooses all of them. */
  ids: string[];
  /** More specific options, offered in a disclosure under it: a field's jobs, the three regions. */
  refinements: Choice[];
  /** The label over the refinements, shown once the choice is ticked, e.g. "Narrow to your job". */
  refineLabel?: string;
};
export type Area = { id: string; title: string; options: AreaOption[] };

const choice = (id: string): Choice => {
  const c = CHOICES.get(id);
  if (!c) throw new Error(`Unknown choice ${id}`);
  return c;
};
const option = (key: string, label: string, ids: string[], refine?: { label: string; ids: string[] }): AreaOption => {
  ids.forEach(choice);
  return { key, label, ids, refinements: (refine?.ids ?? []).map(choice), refineLabel: refine?.label };
};
const jobs = (industry: string) => [...CHOICES.values()].filter((c) => c.parent === industry).map((c) => c.id);

export const AREAS: Area[] = [
  {
    id: "home-family",
    title: "Home & family",
    options: [
      option("renting", "I rent, or lack stable housing", ["renter", "unhoused"]),
      option("owning", "I own a home", ["homeowner"]),
      option("children", "I’m raising children or expecting", ["parent", "expecting"]),
      option("k12", "My child is in K–12 school", ["k12"]),
      option("college", "I’m in college or paying for it", ["college"]),
      option("caregiving", "I care for an older or disabled relative", ["caregiver"]),
      option("military", "I’m a veteran or in a military family", ["veteran"]),
    ],
  },
  {
    id: "health",
    title: "Health & wellbeing",
    options: [
      option("medicaid", "I have Medicaid or CHIP", ["medicaid"]),
      option("medicare", "I have Medicare", ["medicare"]),
      option("insurance", "I have health insurance, or none", ["private_insurance", "uninsured"]),
      option("disability", "I live with a disability", ["disability"]),
      option("mental-health", "I use mental health or substance use care", ["mental_health"]),
      option("later-life", "I’m retired, or 65 or older", ["retired", "older"]),
    ],
  },
  {
    id: "money",
    title: "Money & everyday life",
    options: [
      option("income", "I live on a limited income", ["limited_income"]),
      option("prices", "I shop for groceries and everyday goods", ["consumer", "food"]),
      option("utilities", "I pay utility bills", ["utility_bills"]),
      option("taxes", "I pay taxes", ["taxes"]),
      option("driving", "I drive or commute", ["driver"]),
      option("rights", "I care about voting, privacy and equal treatment", ["rights"]),
      option("place", "I live in a rural, border or coastal area", ["rural", "border", "coast"], {
        label: "Narrow to your region",
        ids: ["rural", "border", "coast"],
      }),
    ],
  },
  {
    id: "work",
    title: "Work & business",
    options: [
      option("working", "I work, or I’m looking for work", ["employed", "job_seeker"]),
      option("business", "I run a business", ["small_business"]),
      option("health-care", "I work in health care", ["healthcare"], { label: "Narrow to your job", ids: jobs("healthcare") }),
      option("education", "I work in education", ["education"], { label: "Narrow to your job", ids: jobs("education") }),
      option("government", "I work in government or public safety", ["government"], { label: "Narrow to your job", ids: jobs("government") }),
      option("finance-tech-retail", "I work in finance, technology or retail", ["finance", "technology", "retail_hospitality"], {
        label: "Narrow to your field or job",
        ids: ["finance", "finance.insurance_agent", "technology", "retail_hospitality"],
      }),
      option("building-trades", "I work in construction, real estate or a licensed trade", ["construction_real_estate", "independent_professionals"], {
        label: "Narrow to your field",
        ids: ["construction_real_estate", "independent_professionals"],
      }),
      option("energy-farming", "I work in energy, manufacturing or farming", ["manufacturing_logistics", "agriculture"], {
        label: "Narrow to your field",
        ids: ["manufacturing_logistics", "agriculture"],
      }),
    ],
  },
  {
    // Laws that address a characteristic, not the visitor's own race, sex, gender or religion: nothing here asks which
    // one is theirs. Each matches only bills whose reviewed summary classifies an impact on that group, with a quote
    // of the bill naming it (never a name pattern or an official subject). Kept on the device only with its own
    // consent (edition-preferences.ts). "Prefer not to say" is offered in the category and chooses nothing.
    id: "identity",
    title: "Identity & community",
    options: [
      option("race-ethnicity", "Race and ethnicity", ["race_ethnicity"]),
      option("sex", "Sex", ["sex"]),
      option("gender-identity", "Gender identity", ["gender_identity"]),
      option("religion", "Religion or belief", ["religion"]),
    ],
  },
];

/** Every granular option an area offers, as a broad choice or a refinement. */
export const areaIds = (area: Area): string[] => [...new Set(area.options.flatMap((o) => [...o.ids, ...o.refinements.map((r) => r.id)]))];

/** A broad choice is ticked when any of the granular options it stands for is chosen. */
export const isChosen = (o: AreaOption, chosen: ReadonlySet<string>) => o.ids.some((id) => chosen.has(id));

/** The granular choices after ticking or unticking a broad choice. Unticking also clears its refinements. */
export function toggleOption(o: AreaOption, chosen: readonly string[]): string[] {
  const set = new Set(chosen);
  if (isChosen(o, set)) {
    for (const id of [...o.ids, ...o.refinements.map((r) => r.id)]) set.delete(id);
  } else {
    for (const id of o.ids) set.add(id);
  }
  return [...set];
}

/** Whether a broad choice shows as ticked: it, or any of its refinements, is chosen. A refinement on its own (a nurse,
 * without the whole of health care) still shows the field ticked, with the job ticked under it. */
export const isOn = (o: AreaOption, chosen: ReadonlySet<string>) => isChosen(o, chosen) || o.refinements.some((r) => chosen.has(r.id));

/** The granular choices after ticking or unticking a broad choice as the visitor sees it (isOn): unticking clears it
 * and its refinements; ticking chooses what it stands for. */
export function toggleShown(o: AreaOption, chosen: readonly string[]): string[] {
  const set = new Set(chosen);
  if (isOn(o, set)) {
    for (const id of [...o.ids, ...o.refinements.map((r) => r.id)]) set.delete(id);
    return [...set];
  }
  return toggleOption(o, chosen);
}

/** How many things a visitor has ticked in an area, as they see them: broad choices, plus refinements chosen on their
 * own (a refinement that is also part of a ticked broad choice isn't counted twice). */
export function chosenCount(area: Area, chosen: ReadonlySet<string>): number {
  let n = 0;
  for (const o of area.options) {
    if (isChosen(o, chosen)) n += 1;
    n += o.refinements.filter((r) => chosen.has(r.id) && !o.ids.includes(r.id)).length;
  }
  return n;
}

/** How many of an area's circumstances show as ticked (isOn): the number on its header. */
export const shownCount = (area: Area, chosen: ReadonlySet<string>) => area.options.filter((o) => isOn(o, chosen)).length;
