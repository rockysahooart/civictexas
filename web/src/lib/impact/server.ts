import "server-only";
import { asPublic } from "../db";
import taxonomy from "./taxonomy.json";
import { clipSentences } from "../typography";
import { assessEligibility, type SummaryImpactContent } from "./eligibility";
import { billEvidence } from "./index";
import { officialBillUrl, type BriefingBill, type BriefingIndex } from "./lenses";

type Row = Omit<BriefingBill, "evidence" | "reviewed" | "subject_ids" | "eligible" | "awaiting" | "analysis"> & {
  subjects: string[];
  content: SummaryImpactContent | null;
  summary_current: boolean | null;
};

/**
 * Every bill with the groups it relates to and what a briefing shows. The same for every visitor and holds no
 * personal data: matching to the circumstances, professions or groups a visitor chooses happens in their browser.
 */
export async function getImpactIndex(): Promise<BriefingIndex> {
  const [rows, sessions] = await asPublic((tx) => Promise.all([tx<Row[]>`
      select b.session_id, b.bill_type, b.bill_number, b.identifier, b.chamber, b.caption, b.status,
             f.filed_date::text as filed_date, b.subjects,
             b.last_action_date::text as last_action_date, b.last_action_text,
             b.last_synced_at, b.official_url,
             s.content, s.bill_version_id = lv.id as summary_current
      from bills b
      left join lateral (select min(a.action_date) as filed_date from bill_actions a
                         where a.bill_id = b.id and a.description ilike 'Filed%') f on true
      left join lateral (select v.id from bill_versions v where v.bill_id = b.id order by v.ordinal desc limit 1) lv
        on true
      -- RLS returns only approved summaries to the public. The newest reviewed version wins; only the fields a
      -- briefing and the eligibility rule read are fetched.
      left join lateral (select s.bill_version_id,
                                jsonb_build_object('overview', s.content->'overview',
                                                   'population_impacts', s.content->'population_impacts',
                                                   'affected_groups', s.content->'affected_groups',
                                                   'exceptions_and_conditions', s.content->'exceptions_and_conditions')
                                  as content
                         from ai_summaries s join bill_versions v on v.id = s.bill_version_id
                         where s.bill_id = b.id order by v.ordinal desc, s.reviewed_at desc nulls last limit 1) s
        on true
      order by f.filed_date desc nulls last, b.session_id desc, b.bill_number desc`,
    tx<BriefingIndex["sessions"]>`
      select id, name, start_date::text as start_date, end_date::text as end_date
      from legislative_sessions order by start_date desc nulls last`,
  ]));
  // Official subjects are shared by many bills: send each once and refer to it by position.
  const subjectTable: string[] = [];
  const subjectIndex = new Map<string, number>();
  const idOf = (s: string) => {
    let i = subjectIndex.get(s);
    if (i === undefined) {
      i = subjectTable.push(s) - 1;
      subjectIndex.set(s, i);
    }
    return i;
  };
  return {
    generated_at: new Date().toISOString(),
    taxonomy_version: taxonomy.version,
    sessions,
    subjects: subjectTable,
    bills: rows.map(({ subjects, content, summary_current, last_synced_at, last_action_text, ...bill }) => {
      const reviewed = content !== null;
      // For the directory's filter: a reviewed summary replaces subject-only evidence for the groups it classifies.
      const evidence = billEvidence(subjects ?? [], content?.population_impacts ?? null);
      // For briefings: the shared eligibility rule. Ineligible bills carry only why they are waiting.
      const e = assessEligibility({ content, summaryCurrent: summary_current === true, status: bill.status });
      return {
        ...bill,
        caption: bill.caption.slice(0, 280),
        reviewed,
        evidence,
        subject_ids: (subjects ?? []).map(idOf),
        // The filing itself is already shown by filed_date; only later actions need their words.
        last_action_text:
          last_action_text && bill.last_action_date && (!bill.filed_date || bill.last_action_date > bill.filed_date)
            ? last_action_text.slice(0, 200)
            : null,
        // Sent only when it differs from the Legislature's standard address (see officialBillUrl).
        official_url: bill.official_url === officialBillUrl(bill) ? null : bill.official_url,
        last_synced_at: last_synced_at ? new Date(last_synced_at).toISOString().slice(0, 19) + "Z" : null,
        eligible: e.eligible,
        awaiting: e.eligible ? null : e.reason,
        analysis: e.eligible
          ? {
              ...e.analysis,
              overview: clipSentences(e.analysis.overview, 420),
              // A briefing shows two; the bill page has them all.
              exceptions: e.analysis.exceptions.slice(0, 2),
            }
          : null,
      };
    }),
  };
}
