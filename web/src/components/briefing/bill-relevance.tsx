import { AWAITING_REASONS, assessEligibility, type SummaryImpactContent } from "@/lib/impact/eligibility";
import { INDUSTRIES, evidenceFor, reasonText } from "@/lib/impact/choices";
import { keepLastWordsTogether } from "@/lib/typography";
import { WhyInYourEdition } from "./why-in-briefing";
import { More } from "@/components/more";

/**
 * On a bill page, under the same eligibility rule as the front page. "Why this is in your edition" compares the
 * visitor's choices in the browser only; "Professional relevance" is the same for everyone and names a field only
 * where the reviewed analysis classifies an impact on it or names a group in it with a cited effect.
 */
/** "What this means for you", for the top of a bill page. */
export function PersonalRelevance({
  content,
  summaryCurrent,
  status,
}: {
  content: SummaryImpactContent | null;
  summaryCurrent: boolean;
  status: string | null;
}) {
  const e = assessEligibility({ content, summaryCurrent, status });
  return <WhyInYourEdition analysis={e.eligible ? e.analysis : null} awaiting={e.eligible ? null : e.reason} onlyMatches />;
}

export function BillRelevance({
  content,
  summaryCurrent,
  status,
  personal = true,
}: {
  content: SummaryImpactContent | null;
  summaryCurrent: boolean;
  status: string | null;
  /** Whether to include "What this means for you" (the bill page shows it near the top instead). */
  personal?: boolean;
}) {
  const e = assessEligibility({ content, summaryCurrent, status });
  const awaiting = e.eligible ? null : AWAITING_REASONS.find((r) => r.id === e.reason)!;
  const fields = e.eligible
    ? INDUSTRIES.map(({ choice }) => evidenceFor(choice, e.analysis)).filter((x) => x !== null)
    : [];
  return (
    <>
      {personal && <WhyInYourEdition analysis={e.eligible ? e.analysis : null} awaiting={awaiting?.label ?? null} />}
      {fields.length > 0 && (
        // Secondary to the groups above: the same findings, sorted by field of work, one step away.
        <More label={`Fields of work it names (${fields.length})`} className="measure">
          <ul aria-label="Fields of work it names" className="space-y-2">
            {fields.map((f) => {
              const r = reasonText(f);
              return (
                <li key={f.choice.id}>
                  <span className="font-medium">{f.choice.label}: </span>
                  {keepLastWordsTogether(r.text)}
                  {r.condition && <span className="block text-body text-ink-muted">Only if: {r.condition}</span>}
                  {r.source === "named" && <span className="block text-body text-ink-muted">The bill names “{r.label}”.</span>}
                </li>
              );
            })}
          </ul>
        </More>
      )}
    </>
  );
}
