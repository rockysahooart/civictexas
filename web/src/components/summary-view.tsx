import { formatTimestampDate } from "@/lib/format";
// Renders an approved plain-language summary. Shape is defined in summarization/civictexas_summarize/schema.py.
import {
  Attribution,
  Cites,
  Uncertainties,
} from "@/components/explanations/explanation-frame";
import type { Summary } from "@/lib/bills";
import { LEVEL_BY_ID, POPULATION_BY_ID, subjectEvidence } from "@/lib/impact";
import { keepLastWordsTogether } from "@/lib/typography";
import type { Citation } from "@/lib/explanations";

type Statement = { text: string; citations: Citation[] };
type Affected = {
  group: string;
  effect: string;
  basis: "stated" | "inferred";
  citations: Citation[];
};
type PopulationImpact = {
  population: string;
  applicability: "direct" | "conditional" | "indirect" | "general";
  explanation: string;
  condition: string | null;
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
  /** Added 2026-12-05 (impact taxonomy); absent from summaries stored earlier. */
  population_impacts?: PopulationImpact[];
};

function provenance(summary: Summary) {
  return {
    reviewedAt: summary.reviewed_at,
    versionDescription: summary.version_description,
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
    <section className="measure space-y-2">
      <h3 className="font-medium">{title}</h3>
      <ul className="ml-5 list-disc space-y-2">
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
            <span className="tabular-nums text-sm">{c.section}</span>
            <q className="text-sm [overflow-wrap:anywhere]">{c.quote}</q>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** "What does it mean?": overview, provisions, changes, conditions, dates and fiscal information. */
export function SummaryView({ summary, staleSince = null }: { summary: Summary; staleSince?: Date | null }) {
  const c = summary.content as SummaryContent;
  return (
    <article aria-labelledby={`summary-${summary.id}`} className="space-y-6">
      <Attribution id={`summary-${summary.id}`} provenance={provenance(summary)} />
      <SummaryStaleNote staleSince={staleSince} />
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
      <Uncertainties items={c.uncertainties} />
      <QuotedSources content={c} />
    </article>
  );
}

/** "How could it affect you?": who the bill could matter to, each marked as stated in the bill or inferred. */
export function AffectedGroupsView({ summary }: { summary: Summary }) {
  const c = summary.content as SummaryContent;
  if (!c.affected_groups?.length) return null;
  return (
    <div className="space-y-6">
      <p className="measure text-sm text-ink-muted">
        People and organizations the {summary.version_description} version
        could matter to, from the summary above. &ldquo;Stated in the bill&rdquo; means the text names them;
        &ldquo;Inferred&rdquo; is a cautious reading. Whether it applies to you
        depends on the final text and your circumstances. This is not legal
        advice.
      </p>
      <ul className="space-y-6">
        {c.affected_groups.map((g, i) => (
          <li
            key={i}
            className="grid gap-x-6 gap-y-1 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]"
          >
            <p className="font-medium">
              {keepLastWordsTogether(g.group)}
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
    </div>
  );
}

/** Groups from the impact taxonomy the bill could apply to, and how, each citing the bill text. */
export function PopulationImpactsView({ summary }: { summary: Summary }) {
  const c = summary.content as SummaryContent;
  const items = (c.population_impacts ?? []).filter((i) => POPULATION_BY_ID.has(i.population));
  if (!items.length) return null;
  const order = ["direct", "conditional", "indirect", "general"];
  items.sort((a, b) => order.indexOf(a.applicability) - order.indexOf(b.applicability));
  return (
    <section aria-labelledby="impact-groups" className="space-y-4">
      <h3 id="impact-groups" className="font-medium">
        Groups it could apply to
      </h3>
      <ul className="space-y-5">
        {items.map((i) => (
          <li key={i.population} className="grid gap-x-6 gap-y-1 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
            <p className="font-medium">
              {keepLastWordsTogether(POPULATION_BY_ID.get(i.population)!.label)}
              <span className="type-label mt-0.5 block font-normal">{LEVEL_BY_ID.get(i.applicability)?.label}</span>
            </p>
            <div className="measure">
              <p>
                {i.explanation}
                <Cites citations={i.citations} />
              </p>
              {i.condition && <p className="text-sm text-ink-muted">Condition: {i.condition}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Before review: groups named by the bill's official subjects, marked as not yet checked. */
export function SubjectGroupsView({ subjects }: { subjects: string[] }) {
  const evidence = subjectEvidence(subjects);
  const named = Object.entries(evidence).filter(([, e]) => e.source === "subject" && e.strength === "named");
  if (!named.length) return null;
  return (
    <p className="text-sm">
      <span className="font-medium">Filed under subjects about: </span>
      {named.map(([id]) => POPULATION_BY_ID.get(id)!.label.toLowerCase()).join(", ")}.{" "}
      <span className="text-ink-muted">How the text applies to them has not been checked yet.</span>
    </p>
  );
}

/**
 * When the record hasn't been confirmed recently, a summary must not look current:
 * the Legislature may have published a newer version since the last check.
 */
export function SummaryStaleNote({ staleSince }: { staleSince: Date | null }) {
  if (!staleSince) return null;
  return (
    <p className="measure text-sm text-warning-ink">
      Our copy of this bill was last checked on <span className="meta">{formatTimestampDate(staleSince)}</span>. A newer version
      may have been published since; this summary describes only the version named above.
    </p>
  );
}

