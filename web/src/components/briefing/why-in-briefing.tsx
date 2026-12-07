"use client";

import Link from "next/link";
import { CHOICES, evidenceFor, reasonText, type Choice } from "@/lib/impact/choices";
import type { ImpactAnalysis } from "@/lib/impact/eligibility";
import { useEditionPrefs } from "@/lib/edition-preferences";
import { keepLastWordsTogether } from "@/lib/typography";

/**
 * For a visitor who has chosen parts of their life or work in this browser: whether this bill is in their edition,
 * and why. The page is the same for everyone; the comparison happens here and is never sent.
 */
export function WhyInYourEdition({ analysis, awaiting }: { analysis: ImpactAnalysis | null; awaiting: string | null }) {
  const { prefs, hydrated } = useEditionPrefs();
  if (!hydrated || prefs.choices.length === 0) return null;
  const chosen = prefs.choices.map((id) => CHOICES.get(id)).filter((c): c is Choice => Boolean(c));
  const mine = analysis ? chosen.map((c) => evidenceFor(c, analysis)).filter((e) => e !== null) : [];
  return (
    <section aria-labelledby="why-in-edition" className="measure space-y-3">
      <h3 id="why-in-edition" className="type-subsection border-t border-ink pt-3">
        {mine.length > 0 ? "Why this is in your edition" : "Your edition"}
      </h3>
      {awaiting ? (
        <p className="text-sm">
          {keepLastWordsTogether(
            `Not in your edition. The front page includes only bills with a complete impact analysis, and this one is waiting (${awaiting.toLowerCase()}).`,
          )}
        </p>
      ) : mine.length === 0 ? (
        <p className="text-sm">
          {keepLastWordsTogether(
            "Not in your edition: its reviewed analysis doesn’t name a group within what you chose. That isn’t a finding that it can’t affect you.",
          )}
        </p>
      ) : (
        <dl className="space-y-3 text-sm">
          {mine.map((e) => {
            const r = reasonText(e);
            return (
              <div key={e.choice.id}>
                <dt className="font-medium">For someone who {e.choice.phrase}</dt>
                <dd className="mt-1">
                  {r.source === "named" && <span className="text-ink-muted">The bill names “{r.label}”: </span>}
                  {keepLastWordsTogether(r.text)}
                  {r.condition && <span className="block text-ink-muted">Only if: {r.condition}</span>}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
      <p className="text-sm text-ink-muted">
        Your choices are kept in this browser only.{" "}
        <Link href="/#your-edition" className="link">
          Your edition
        </Link>
      </p>
    </section>
  );
}
