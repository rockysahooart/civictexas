import Link from "next/link";
import { AWAITING_REASONS, assessEligibility, type SummaryImpactContent } from "@/lib/impact/eligibility";
import { CIRCUMSTANCES, LEVEL_WORDS, PROFESSIONS, explainImpact, lensImpacts, type LensKind } from "@/lib/impact/lenses";
import { keepLastWordsTogether } from "@/lib/typography";
import { WhyInYourBriefing, type LensReason } from "./why-in-briefing";

const AWAITING_PATH = "/awaiting-impact-analysis";

/**
 * Part C additions on a bill page, under the same eligibility rule as the briefings. "Why this is in your
 * briefing" compares the visitor's choices in the browser only; "Professional relevance" is the same for everyone
 * and names an occupation only where the reviewed analysis classifies one.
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
  const reasons: LensReason[] = [];
  if (e.eligible) {
    for (const [kind, lenses] of [
      ["circumstances", CIRCUMSTANCES],
      ["professions", PROFESSIONS],
    ] as [LensKind, typeof CIRCUMSTANCES][]) {
      for (const lens of lenses) {
        const impacts = lensImpacts(lens, e.analysis);
        if (impacts.length > 0)
          reasons.push({
            kind,
            id: lens.id,
            label: lens.label,
            impacts: impacts.map((i) => ({ level: LEVEL_WORDS[i.level].label, text: explainImpact(i), condition: i.condition })),
          });
      }
    }
  }
  const awaiting = e.eligible ? null : AWAITING_REASONS.find((r) => r.id === e.reason)!;
  const professions = reasons.filter((r) => r.kind === "professions");
  return (
    <>
      <WhyInYourBriefing reasons={reasons} awaiting={awaiting?.label ?? null} />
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
        ) : professions.length === 0 ? (
          <p className="text-sm text-ink-muted">
            {keepLastWordsTogether(
              "Its reviewed impact analysis doesn’t name an occupation or business group TexCivic follows. The groups it does name are above.",
            )}
          </p>
        ) : (
          <dl className="space-y-3 text-sm">
            {professions.map((r) => (
              <div key={r.id}>
                <dt className="font-medium">{r.label}</dt>
                {r.impacts.map((i, k) => (
                  <dd key={k} className="mt-1">
                    <span className="type-label mr-2 text-ink-muted">{i.level}</span>
                    {keepLastWordsTogether(i.text)}
                    {i.condition && <span className="block text-ink-muted">Only if: {i.condition}</span>}
                  </dd>
                ))}
              </div>
            ))}
          </dl>
        )}
        <p className="text-sm">
          <Link href="/my-profession" className="link">
            Follow a profession
          </Link>
        </p>
      </section>
    </>
  );
}
