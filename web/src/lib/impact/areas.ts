// The front page's four areas of personalization. A presentation grouping only: every option keeps its id, its
// facet or industry, and its matching rules (choices.ts), so stored choices, impact classifications and coverage
// are unchanged. Each area has the same structure: a title, then named groups of options. Every option appears in
// exactly one area (areas.test.ts).
import { CHOICES, FACETS, INDUSTRIES, type Choice } from "./choices";

export type AreaGroup = {
  key: string;
  label: string;
  /** Options, each with the more specific options under it (an industry's occupations). */
  options: { choice: Choice; children: Choice[] }[];
};
export type Area = { id: string; title: string; groups: AreaGroup[] };

const choice = (id: string): Choice => {
  const c = CHOICES.get(id);
  if (!c) throw new Error(`Unknown choice ${id}`);
  return c;
};
const facet = (id: string) => {
  const f = FACETS.find((x) => x.id === id);
  if (!f) throw new Error(`Unknown facet ${id}`);
  return f.choices;
};
const flat = (list: Choice[]) => list.map((c) => ({ choice: c, children: [] }));
const group = (key: string, label: string, list: Choice[]): AreaGroup => ({ key, label, options: flat(list) });

export const AREAS: Area[] = [
  {
    id: "home-family",
    title: "Home & family",
    groups: [
      group("home", "Home", facet("home")),
      group("family", "Family and caregiving", [...facet("family"), choice("veteran")]),
      group("school", "School", facet("school")),
    ],
  },
  {
    id: "health",
    title: "Health & wellbeing",
    groups: [group("health", "Health care", facet("health")), group("later-life", "Later life", facet("later_life"))],
  },
  {
    id: "money",
    title: "Money & everyday life",
    groups: [
      group("money", "Money and everyday costs", facet("money")),
      group("everyday", "Getting around and public life", [...facet("getting_around"), ...facet("rights")]),
      group("place", "Where you live", [choice("rural"), choice("border"), choice("coast")]),
    ],
  },
  {
    id: "work",
    title: "Work & business",
    groups: [
      group("work", "Your work", facet("work")),
      {
        key: "field",
        label: "Your field and job",
        options: INDUSTRIES.map((i) => ({ choice: i.choice, children: i.occupations })),
      },
    ],
  },
];

/** Every option in area order, more specific options after their field. */
export const AREA_CHOICES: Choice[] = AREAS.flatMap((a) => a.groups.flatMap((g) => g.options.flatMap((o) => [o.choice, ...o.children])));
