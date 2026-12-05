import "server-only";
import { asPublic } from "../db";
import taxonomy from "./taxonomy.json";
import { POPULATION_BY_ID, subjectEvidence, type Evidence, type ImpactIndex, type IndexedBill } from "./index";

type Row = Omit<IndexedBill, "evidence" | "reviewed"> & {
  subjects: string[];
  impacts: { population: string; applicability: string; explanation: string; condition: string | null }[] | null;
};

const REVIEWED_LEVELS = new Set(["direct", "conditional", "indirect", "general"]);

/**
 * Every bill with the groups it relates to. The same for every visitor and holds no personal data: filtering by
 * the groups a visitor chooses happens in their browser.
 */
export async function getImpactIndex(): Promise<ImpactIndex> {
  const rows = await asPublic(
    (tx) => tx<Row[]>`
      select b.session_id, b.bill_type, b.bill_number, b.identifier, b.chamber, b.caption, b.status,
             f.filed_date::text as filed_date, b.subjects,
             s.content->'population_impacts' as impacts
      from bills b
      left join lateral (select min(a.action_date) as filed_date from bill_actions a
                         where a.bill_id = b.id and a.description ilike 'Filed%') f on true
      -- RLS returns only approved summaries to the public. The newest reviewed version wins.
      left join lateral (select s.content from ai_summaries s join bill_versions v on v.id = s.bill_version_id
                         where s.bill_id = b.id order by v.ordinal desc, s.reviewed_at desc nulls last limit 1) s
        on true
      order by f.filed_date desc nulls last, b.session_id desc, b.bill_number desc`,
  );
  return {
    generated_at: new Date().toISOString(),
    taxonomy_version: taxonomy.version,
    bills: rows.map(({ subjects, impacts, ...bill }) => {
      const evidence: Record<string, Evidence> = subjectEvidence(subjects ?? []);
      const reviewed = Array.isArray(impacts);
      if (reviewed) {
        // A reviewed summary replaces subject-only evidence for the groups it classifies.
        for (const i of impacts!) {
          if (!POPULATION_BY_ID.has(i.population) || !REVIEWED_LEVELS.has(i.applicability)) continue;
          evidence[i.population] = {
            source: "reviewed",
            level: i.applicability as Exclude<Evidence["level"], "undetermined">,
            explanation: i.explanation,
            condition: i.condition ?? null,
          };
        }
      }
      return { ...bill, caption: bill.caption.slice(0, 280), reviewed, evidence };
    }),
  };
}
