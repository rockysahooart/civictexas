import Link from "next/link";
import { AWAITING_REASONS, assessEligibility, type SummaryImpactContent } from "@/lib/impact/eligibility";
import { INDUSTRIES, evidenceFor, reasonText } from "@/lib/impact/choices";
import { keepLastWordsTogether } from "@/lib/typography";
import { WhyInYourEdition } from "./why-in-briefing";

const AWAITING_PATH = "/awaiting-impact-analysis";

/**
 * On a bill page, under the same eligibility rule as the front page. "Why this is in your edition" compares the
 * visitor's choices in the browser only; "Professional relevance" is the same for everyone and names a field only
 * where the reviewed analysis classifies an impact on it or names a group in it with a cited effect.
 */
export function BillRelevance({
  content,
  summaryCurrent,
  status,
}: {
  content: SummaryImpactContent | null;
  summaryCurrent: boolean;
  status: string | null;
}) {
  const e = assessEligibility({ content, summaryCurrent, status });
  const awaiting = e.eligible ? null : AWAITING_REASONS.find((r) => r.id === e.reason)!;
  const fields = e.eligible
    ? INDUSTRIES.map(({ choice }) => evidenceFor(choice, e.analysis)).filter((x) => x !== null)
    : [];
  return (
    <>
      <WhyInYourEdition analysis={e.eligible ? e.analysis : null} awaiting={awaiting?.label ?? null} />
      <section aria-labelledby="professional-relevance" className="measure space-y-3">
        <h3 id="professional-relevance" className="type-subsection border-t border-ink pt-3">
          Professional relevance
        </h3>
        {awaiting ? (
          <p className="text-sm">
            {keepLastWordsTogether(`Awaiting impact analysis: ${awaiting.text}`)}{" "}
            <Link href={AWAITING_PATH} className="link">
              What this means
            </Link>
          </p>
        ) : fields.length === 0 ? (
          <p className="text-sm text-ink-muted">
            {keepLastWordsTogether(
              "Its reviewed analysis doesn’t name a field of work TexCivic follows. The groups it does name are above.",
            )}
          </p>
        ) : (
          <dl className="space-y-3 text-sm">
            {fields.map((f) => {
              const r = reasonText(f);
              return (
                <div key={f.choice.id}>
                  <dt className="font-medium">{f.choice.label}</dt>
                  <dd className="mt-1">
                    {r.source === "named" && <span className="text-ink-muted">Names “{r.label}”: </span>}
                    {keepLastWordsTogether(r.text)}
                    {r.condition && <span className="block text-ink-muted">Only if: {r.condition}</span>}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
      </section>
    </>
  );
}
