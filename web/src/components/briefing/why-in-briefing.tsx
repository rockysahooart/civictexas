"use client";

import Link from "next/link";
import { CHOICES, evidenceFor, reasonLead, reasonText, type Choice } from "@/lib/impact/choices";
import type { ImpactAnalysis } from "@/lib/impact/eligibility";
import { useEditionPrefs } from "@/lib/edition-preferences";
import { keepLastWordsTogether } from "@/lib/typography";

/**
 * For a visitor who has chosen parts of their life or work in this browser: whether this bill is in their edition,
 * and why. The page is the same for everyone; the comparison happens here and is never sent.
 */
export function WhyInYourEdition({
  analysis,
  awaiting,
  onlyMatches = false,
}: {
  analysis: ImpactAnalysis | null;
  awaiting: string | null;
  /** Show nothing unless the bill matches the reader's choices. */
  onlyMatches?: boolean;
}) {
  const { prefs, hydrated } = useEditionPrefs();
  if (!hydrated || prefs.choices.length === 0) return null;
  const chosen = prefs.choices.map((id) => CHOICES.get(id)).filter((c): c is Choice => Boolean(c));
  const mine = analysis ? chosen.map((c) => evidenceFor(c, analysis)).filter((e) => e !== null) : [];
  if (awaiting || (onlyMatches && mine.length === 0)) return null;
  return (
    <section aria-labelledby="why-in-edition" className="why-for-you measure space-y-2">
      <h3 id="why-in-edition" className="type-subsection">
        {mine.length > 0 ? "What this means for you" : "Your interests"}
      </h3>
      {mine.length === 0 ? (
        <p>
          {keepLastWordsTogether(
            "This summary doesn’t name anyone in what you chose. That doesn’t rule out that it’s relevant to you.",
          )}
        </p>
      ) : (
        <ul className="space-y-2">
          {mine.map((e) => {
            const r = reasonText(e);
            return (
              <li key={e.choice.id}>
                <span className="for-you__label">{reasonLead(e.choice)}: </span>
                {keepLastWordsTogether(r.text)}
                {r.condition && <span className="block text-body text-ink-muted">Only if: {r.condition}</span>}
                {r.source === "named" && <span className="block text-body text-ink-muted">The bill names “{r.label}”.</span>}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-body text-ink-muted">
        Based on the interests you chose on{" "}
        <Link href="/#your-edition" className="link">
          For you
        </Link>
        . They stay in this browser.
      </p>
    </section>
  );
}
