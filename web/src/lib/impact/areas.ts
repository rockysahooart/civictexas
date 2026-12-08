// The front page's four areas of personalization, each a short list of broad, plain choices (six to eight), with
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
  /** The disclosure's label, e.g. "Choose a job". */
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
      option("renting", "Renting, or without stable housing", ["renter", "unhoused"]),
      option("owning", "Owning a home", ["homeowner"]),
      option("children", "Raising children or expecting", ["parent", "expecting"]),
      option("k12", "A child in K–12 school", ["k12"]),
      option("college", "College and its costs", ["college"]),
      option("caregiving", "Caring for an older or disabled relative", ["caregiver"]),
      option("military", "A veteran or military family", ["veteran"]),
    ],
  },
  {
    id: "health",
    title: "Health & wellbeing",
    options: [
      option("medicaid", "Medicaid or CHIP", ["medicaid"]),
      option("medicare", "Medicare", ["medicare"]),
      option("insurance", "Health insurance, or having none", ["private_insurance", "uninsured"]),
      option("disability", "Living with a disability", ["disability"]),
      option("mental-health", "Mental health or substance use care", ["mental_health"]),
      option("later-life", "Retired, or 65 and older", ["retired", "older"]),
    ],
  },
  {
    id: "money",
    title: "Money & everyday life",
    options: [
      option("income", "A limited income", ["limited_income"]),
      option("prices", "Groceries, prices and consumer protection", ["consumer", "food"]),
      option("utilities", "Utility bills", ["utility_bills"]),
      option("taxes", "Taxes", ["taxes"]),
      option("driving", "Driving or commuting", ["driver"]),
      option("rights", "Voting, privacy and equal treatment", ["rights"]),
      option("place", "A rural, border or coastal community", ["rural", "border", "coast"], {
        label: "Choose a region",
        ids: ["rural", "border", "coast"],
      }),
    ],
  },
  {
    id: "work",
    title: "Work & business",
    options: [
      option("working", "Working, or looking for work", ["employed", "job_seeker"]),
      option("business", "Running a business", ["small_business"]),
      option("health-care", "Health care", ["healthcare"], { label: "Choose a job", ids: jobs("healthcare") }),
      option("education", "Education", ["education"], { label: "Choose a job", ids: jobs("education") }),
      option("government", "Government and public safety", ["government"], { label: "Choose a job", ids: jobs("government") }),
      option("finance-tech-retail", "Finance, technology and retail", ["finance", "technology", "retail_hospitality"], {
        label: "Choose a field or job",
        ids: ["finance", "finance.insurance_agent", "technology", "retail_hospitality"],
      }),
      option("building-trades", "Construction, real estate and licensed trades", ["construction_real_estate", "independent_professionals"], {
        label: "Choose a field",
        ids: ["construction_real_estate", "independent_professionals"],
      }),
      option("energy-farming", "Energy, manufacturing and farming", ["manufacturing_logistics", "agriculture"], {
        label: "Choose a field",
        ids: ["manufacturing_logistics", "agriculture"],
      }),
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
