// Renders an approved plain-language summary. Shape is defined in summarization/civictexas_summarize/schema.py.
import {
  Cites,
  ExplanationFrame,
} from "@/components/explanations/explanation-frame";
import type { Summary } from "@/lib/bills";
import type { Citation } from "@/lib/explanations";

type Statement = { text: string; citations: Citation[] };
type Affected = {
  group: string;
  effect: string;
  basis: "stated" | "inferred";
  citations: Citation[];
};
export type SummaryContent = {
  overview: Statement;
  key_provisions: Statement[];
  changes_to_existing_law: Statement[];
  /** Added 2026-12-04; absent from summaries stored earlier. */
  exceptions_and_conditions?: Statement[];
  affected_groups: Affected[];
  effective_dates: Statement[];
  fiscal_information: Statement | null;
  uncertainties: string[];
};

function provenance(summary: Summary) {
  return {
    provider: summary.provider,
    model: summary.model_id,
    generatedAt: summary.generated_at,
    reviewedAt: summary.reviewed_at,
    versionCode: summary.version_code,
  };
}

function StatementList({
  title,
  items,
}: {
  title: string;
  items: Statement[] | undefined;
}) {
  if (!items?.length) return null;
  return (
    <section className="space-y-1">
      <h4 className="font-medium">{title}</h4>
      <ul className="ml-5 list-disc space-y-1">
        {items.map((s, i) => (
          <li key={i}>
            {s.text}
            <Cites citations={s.citations} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Every quote the summary relies on, so a reader can check it against the official text. */
function QuotedSources({ content }: { content: SummaryContent }) {
  const all: Citation[] = [
    content.overview,
    ...content.key_provisions,
    ...content.changes_to_existing_law,
    ...(content.exceptions_and_conditions ?? []),
    ...content.effective_dates,
    ...(content.fiscal_information ? [content.fiscal_information] : []),
  ].flatMap((s) => s.citations);
  const seen = new Set<string>();
  const unique = all.filter((c) => {
    const key = `${c.section}|${c.quote}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (unique.length === 0) return null;
  return (
    <details>
      <summary className="min-h-11 py-2 font-medium">
        Quoted from the official text ({unique.length})
      </summary>
      <ul className="space-y-2">
        {unique.map((c, i) => (
          <li
            key={i}
            className="grid gap-x-4 sm:grid-cols-[9rem_minmax(0,1fr)]"
          >
            <span className="font-meta text-sm">{c.section}</span>
            <q className="text-sm [overflow-wrap:anywhere]">{c.quote}</q>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** "What does it mean?": overview, provisions, changes, conditions, dates and fiscal information. */
export function SummaryView({ summary }: { summary: Summary }) {
  const c = summary.content as SummaryContent;
  return (
    <ExplanationFrame
      kind="reviewed_summary"
      headingId={`summary-${summary.id}`}
      provenance={provenance(summary)}
      uncertainties={c.uncertainties}
    >
      <p className="measure text-lg leading-relaxed">
        {c.overview.text}
        <Cites citations={c.overview.citations} />
      </p>
      <StatementList title="What it would do" items={c.key_provisions} />
      <StatementList
        title="How it would change current law"
        items={c.changes_to_existing_law}
      />
      <StatementList
        title="Exceptions and conditions"
        items={c.exceptions_and_conditions}
      />
      <StatementList
        title="When it would take effect"
        items={c.effective_dates}
      />
      {c.fiscal_information && (
        <StatementList
          title="Cost, from the official fiscal note"
          items={[c.fiscal_information]}
        />
      )}
      <QuotedSources content={c} />
    </ExplanationFrame>
  );
}

/** "How could it affect you?": who the bill could matter to, each marked as stated in the bill or inferred. */
export function AffectedGroupsView({ summary }: { summary: Summary }) {
  const c = summary.content as SummaryContent;
  if (!c.affected_groups?.length) return null;
  return (
    <ExplanationFrame
      kind="impact_explanation"
      headingId={`impact-${summary.id}`}
      provenance={provenance(summary)}
      uncertainties={[]}
    >
      <p className="text-sm text-ink-muted">
        People and organizations this version could matter to, read from its
        text. &ldquo;Stated in the bill&rdquo; means the text names them;
        &ldquo;Inferred&rdquo; is a cautious reading. Whether it applies to you
        depends on the final text and your circumstances. This is not legal
        advice.
      </p>
      <ul className="space-y-3">
        {c.affected_groups.map((g, i) => (
          <li
            key={i}
            className="grid gap-x-4 gap-y-1 border-t border-rule pt-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]"
          >
            <p className="font-medium">
              {g.group}
              <span className="meta mt-0.5 block font-normal text-ink-muted">
                {g.basis === "inferred" ? "Inferred" : "Stated in the bill"}
              </span>
            </p>
            <p>
              {g.effect}
              <Cites citations={g.citations} />
            </p>
          </li>
        ))}
      </ul>
    </ExplanationFrame>
  );
}
