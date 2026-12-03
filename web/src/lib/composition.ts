import "server-only";
import { asPublic } from "./db";

export type MemberTerm = {
  legislator_id: string;
  display_name: string;
  full_name: string | null;
  chamber: "house" | "senate";
  party: string | null;
  district: string | null;
};

export type Composition = {
  legislature: number;
  /** e.g. "89th Legislature" */
  name: string;
  members: MemberTerm[];
  checkedAt: Date | null;
};

/** Legislatures for which member terms are stored, newest first. */
export async function getLegislaturesWithMembers(): Promise<number[]> {
  const rows = await asPublic(
    (tx) => tx<{ n: number }[]>`select distinct legislature_number as n from legislator_terms order by 1 desc`,
  );
  return rows.map((r) => r.n);
}

export async function getComposition(legislature: number): Promise<Composition> {
  return asPublic(async (tx) => {
    const members = await tx<MemberTerm[]>`
      select l.id as legislator_id, l.display_name, t.full_name, t.chamber, t.party, t.district
      from legislator_terms t join legislators l on l.id = t.legislator_id
      where t.legislature_number = ${legislature}
      order by t.chamber, nullif(regexp_replace(coalesce(t.district, ''), '[^0-9]', '', 'g'), '')::int nulls last, l.display_name`;
    const [{ checked_at }] = await tx<{ checked_at: Date | null }[]>`
      select max(updated_at) as checked_at from legislator_terms where legislature_number = ${legislature}`;
    return { legislature, name: `${ordinal(legislature)} Legislature`, members, checkedAt: checked_at };
  });
}

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
