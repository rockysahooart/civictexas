// Member labels and vote choices. Party and district are supplementary
// (Open States), shown in plain text with no party colors.

const PARTY_ABBREVIATIONS: Record<string, string> = { Republican: "R", Democratic: "D", Independent: "I", Libertarian: "L" };

export function partyAbbreviation(party: string | null): string | null {
  if (!party) return null;
  return PARTY_ABBREVIATIONS[party] ?? party;
}

/** "Buckley (R, District 54)", or just "Buckley" when no term data exists. */
export function memberLabel(name: string, party: string | null, district: string | null): string {
  const parts = [partyAbbreviation(party), district ? `District ${district}` : null].filter(Boolean);
  return parts.length ? `${name} (${parts.join(", ")})` : name;
}

export const CHOICE_ORDER = ["yea", "nay", "present_not_voting", "absent", "excused", "other"] as const;
export const CHOICE_LABELS: Record<string, string> = {
  yea: "Yea",
  nay: "Nay",
  present_not_voting: "Present, not voting",
  absent: "Absent",
  excused: "Excused",
  other: "Other",
};

export function resultLabel(result: string | null): string | null {
  if (!result) return null;
  const r = result.toLowerCase();
  if (r === "pass" || r === "passed") return "Passed";
  if (r === "fail" || r === "failed") return "Failed";
  return result;
}

export function groupByChoice<T extends { choice: string }>(records: T[]): { choice: string; label: string; records: T[] }[] {
  return CHOICE_ORDER.map((choice) => ({ choice, label: CHOICE_LABELS[choice], records: records.filter((r) => r.choice === choice) }))
    .filter((g) => g.records.length > 0);
}

type Totals = { yeas: number | null; nays: number | null; present_not_voting: number | null; absent: number | null };

/** True when the member list agrees with the published totals (absent includes excused). */
export function listMatchesTotals(totals: Totals, records: { choice: string }[]): boolean {
  const n = (choices: string[]) => records.filter((r) => choices.includes(r.choice)).length;
  return (
    n(["yea"]) === (totals.yeas ?? 0) &&
    n(["nay"]) === (totals.nays ?? 0) &&
    n(["present_not_voting"]) === (totals.present_not_voting ?? 0) &&
    n(["absent", "excused"]) === (totals.absent ?? 0)
  );
}
