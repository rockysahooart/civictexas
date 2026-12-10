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
import { More } from "@/components/more";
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

function Statements({ items }: { items: Statement[] }) {
  return (
    <ul className="ml-5 list-disc space-y-2.5 marker:text-ink-muted">
      {items.map((s, i) => (
        <li key={i}>
          {s.text}
          <Cites citations={s.citations} />
        </li>
      ))}
    </ul>
  );
}

/** Items a list shows before "Show N more": three statements are as much as a reader takes in at once. */
const FIRST = 3;

/** A titled list. Long lists show the first few, with the rest one click away; `folded` keeps it all behind one. */
function StatementList({
  title,
  items,
  first = FIRST,
  folded = false,
}: {
  title: string;
  items: Statement[] | undefined;
  first?: number;
  folded?: boolean;
}) {
  if (!items?.length) return null;
  if (folded)
    return (
      <details className="disclosure measure">
        <summary>
          {title} ({items.length})
        </summary>
        <div className="pt-2 pb-2">
          <Statements items={items} />
        </div>
      </details>
    );
  const head = items.slice(0, first);
  const rest = items.slice(first);
  return (
    <section className="measure space-y-3">
      <h3 className="type-subsection">{title}</h3>
      <Statements items={head} />
      {rest.length > 0 && (
        <More label={`Show ${rest.length} more`} less="Show fewer">
          <Statements items={rest} />
        </More>
      )}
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
    <details className="disclosure measure">
      <summary>Quotes from the bill text ({unique.length})</summary>
      <ul className="space-y-2 pt-2 pb-2">
        {unique.map((c, i) => (
          <li
            key={i}
            className="grid gap-x-4 sm:grid-cols-[9rem_minmax(0,1fr)]"
          >
            <span className="tabular-nums text-body">{c.section}</span>
            <q className="text-body [overflow-wrap:anywhere]">{c.quote}</q>
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * "What it would do": the overview (unless the page already leads with it), the main provisions and when it would
 * take effect; changes to current law, exceptions, open questions and quotes are one click away.
 */
export function SummaryView({
  summary,
  staleSince = null,
  showOverview = true,
}: {
  summary: Summary;
  staleSince?: Date | null;
  showOverview?: boolean;
}) {
  const c = summary.content as SummaryContent;
  return (
    <article aria-labelledby={`summary-${summary.id}`} className="space-y-6">
      <Attribution id={`summary-${summary.id}`} provenance={provenance(summary)} />
      <SummaryStaleNote staleSince={staleSince} />
      {showOverview && (
        <p className="measure text-body">
          {c.overview.text}
          <Cites citations={c.overview.citations} />
        </p>
      )}
      <StatementList title="Main changes" items={c.key_provisions} />
      <StatementList title="When it would take effect" items={c.effective_dates} />
      {c.fiscal_information && <StatementList title="Cost, from the official fiscal note" items={[c.fiscal_information]} />}
      <div className="space-y-1">
        <StatementList title="How it would change current law" items={c.changes_to_existing_law} folded />
        <StatementList title="Exceptions and conditions" items={c.exceptions_and_conditions} folded />
        <Uncertainties items={c.uncertainties} />
        <QuotedSources content={c} />
      </div>
    </article>
  );
}

/** "How could it affect you?": who the bill could matter to, each marked as stated in the bill or inferred. */
export function AffectedGroupsView({ summary }: { summary: Summary }) {
  const c = summary.content as SummaryContent;
  if (!c.affected_groups?.length) return null;
  // The first three groups, then the rest as a continuation of the same list.
  const head = c.affected_groups.slice(0, FIRST);
  const rest = c.affected_groups.slice(FIRST);
  return (
    <div className="space-y-4" style={{ "--more-gap": "1.25rem" } as React.CSSProperties}>
      <GroupList groups={head} />
      {rest.length > 0 && (
        <More label={`Show ${rest.length} more ${rest.length === 1 ? "group" : "groups"}`} less="Show fewer groups">
          <GroupList groups={rest} />
        </More>
      )}
    </div>
  );
}

function GroupList({ groups }: { groups: Affected[] }) {
  return (
    <ul className="space-y-5">
      {groups.map((g, i) => (
        <li key={i} className="grid max-w-[var(--measure-wide)] gap-x-8 gap-y-1 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
          <p className="font-medium">
            {keepLastWordsTogether(g.group)}
            {g.basis === "inferred" && (
              <span className="mt-0.5 block text-body font-normal text-ink-muted">Our reading; not named in the bill</span>
            )}
          </p>
          <p>
            {g.effect}
            <Cites citations={g.citations} />
          </p>
        </li>
      ))}
    </ul>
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
    <details className="disclosure measure">
      <summary>How the summary classifies its reach ({items.length} {items.length === 1 ? "group" : "groups"})</summary>
      <ul className="space-y-4 pt-2 pb-2">
        {items.map((i) => (
          <li key={i.population}>
            <p>
              <span className="font-medium">{POPULATION_BY_ID.get(i.population)!.label}</span>
              <span className="text-ink-muted"> · {LEVEL_BY_ID.get(i.applicability)?.label?.toLowerCase()}</span>
            </p>
            <p>
              {i.explanation}
              <Cites citations={i.citations} />
            </p>
            {i.condition && <p className="text-body text-ink-muted">Only if: {i.condition}</p>}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Before review: groups named by the bill's official subjects, marked as not yet checked. */
export function SubjectGroupsView({ subjects }: { subjects: string[] }) {
  const evidence = subjectEvidence(subjects);
  const named = Object.entries(evidence).filter(([, e]) => e.source === "subject" && e.strength === "named");
  if (!named.length) return null;
  return (
    <p>
      The Legislature lists it under topics about{" "}
      {named.map(([id]) => POPULATION_BY_ID.get(id)!.label.toLowerCase()).join(", ")}. We haven’t checked how the text
      applies to them.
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
    <p className="measure text-body text-warning-ink">
      Our copy of this bill was last checked on <span className="meta">{formatTimestampDate(staleSince)}</span>. A newer version
      may have been published since; this summary describes only the version named above.
    </p>
  );
}

