"use client";

import Link from "next/link";
import type { LensKind } from "@/lib/impact/lenses";
import { usePreferences } from "@/lib/preferences";
import { keepLastWordsTogether } from "@/lib/typography";

export type LensReason = {
  kind: LensKind;
  id: string;
  label: string;
  impacts: { level: string; text: string; condition: string | null }[];
};

/**
 * For a visitor who has chosen circumstances or professions in this browser: whether this bill is in their
 * briefing, and why. The page is the same for everyone; the comparison happens here and is never sent.
 */
export function WhyInYourBriefing({ reasons, awaiting }: { reasons: LensReason[]; awaiting: string | null }) {
  const { prefs, hydrated } = usePreferences();
  if (!hydrated || prefs.circumstances.length + prefs.professions.length === 0) return null;
  const mine = reasons.filter((r) => prefs[r.kind].includes(r.id));
  return (
    <section aria-labelledby="why-in-briefing" className="measure space-y-3">
      <h3 id="why-in-briefing" className="type-subsection border-t border-ink pt-3">
        {mine.length > 0 ? "Why this is in your briefing" : "Your briefing"}
      </h3>
      {awaiting ? (
        <p className="text-sm">
          {keepLastWordsTogether(
            `Not in your briefing. Briefings include only bills with a completed impact analysis, and this one is waiting (${awaiting.toLowerCase()}).`,
          )}
        </p>
      ) : mine.length === 0 ? (
        <p className="text-sm">
          {keepLastWordsTogether(
            "Not in your briefing: its reviewed impact analysis doesn’t name a group within what you chose. That isn’t a finding that it can’t affect you.",
          )}
        </p>
      ) : (
        <dl className="space-y-3 text-sm">
          {mine.map((r) => (
            <div key={`${r.kind}-${r.id}`}>
              <dt className="font-medium">
                {r.label}
                <span className="sr-only">, {r.kind === "circumstances" ? "a circumstance" : "a profession"} you chose</span>
              </dt>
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
      <p className="text-sm text-ink-muted">
        Your choices are kept in this browser only.{" "}
        <Link href={prefs.circumstances.length > 0 ? "/my-life" : "/my-profession"} className="link">
          Open your briefing
        </Link>
      </p>
    </section>
  );
}
