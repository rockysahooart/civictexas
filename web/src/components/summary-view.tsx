// Renders an approved AI summary. Shape is defined in summarization/schema.py.
import { Cites, ExplanationFrame } from "@/components/explanations/explanation-frame";
import type { Summary } from "@/lib/bills";
import type { Citation } from "@/lib/explanations";

type Statement = { text: string; citations: Citation[] };
type Affected = { group: string; effect: string; basis: "stated" | "inferred"; citations: Citation[] };
export type SummaryContent = {
  overview: Statement;
  key_provisions: Statement[];
  changes_to_existing_law: Statement[];
  affected_groups: Affected[];
  effective_dates: Statement[];
  fiscal_information: Statement | null;
  uncertainties: string[];
};

export function SummaryView({ summary }: { summary: Summary }) {
  const c = summary.content as SummaryContent;
  return (
    <ExplanationFrame
      kind="reviewed_summary"
      headingId={`summary-${summary.id}`}
      provenance={{
        provider: summary.provider,
        model: summary.model_id,
        generatedAt: summary.generated_at,
        reviewedAt: summary.reviewed_at,
        versionCode: summary.version_code,
      }}
      uncertainties={c.uncertainties}
    >
      <p>
        {c.overview.text}
        <Cites citations={c.overview.citations} />
      </p>
      {c.key_provisions.length > 0 && (
        <section>
          <h4 className="filing-label text-ink">Key provisions</h4>
          <ul className="ml-5 list-disc">
            {c.key_provisions.map((s, i) => (
              <li key={i}>
                {s.text}
                <Cites citations={s.citations} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {c.affected_groups.length > 0 && (
        <section>
          <h4 className="filing-label text-ink">Who could be affected</h4>
          <ul className="ml-5 list-disc">
            {c.affected_groups.map((g, i) => (
              <li key={i}>
                <strong>{g.group}:</strong> {g.effect}{" "}
                <span className="meta font-semibold">{g.basis === "inferred" ? "[Inferred]" : "[Stated in bill]"}</span>
                <Cites citations={g.citations} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </ExplanationFrame>
  );
}
