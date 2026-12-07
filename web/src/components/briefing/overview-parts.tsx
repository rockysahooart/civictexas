"use client";

import Link from "next/link";
import { useMemo } from "react";
import { LENSES, LENS_BY_ID, awaitingFor, lensCounts, lensHasGroups, matchLenses, type LensKind } from "@/lib/impact/lenses";
import { useBriefingIndex } from "@/lib/impact/use-index";
import { preselect, usePreferences } from "@/lib/preferences";
import { keepLastWordsTogether } from "@/lib/typography";

const HREF: Record<LensKind, string> = { circumstances: "/my-life", professions: "/my-profession" };
const n = (x: number) => x.toLocaleString("en-US");

/**
 * A starting point on the overview: a link to the briefing that also adds this choice in the browser. Without
 * JavaScript it is an ordinary link. The choice never goes in the address.
 */
export function StartingPoint({ kind, id }: { kind: LensKind; id: string }) {
  const lens = LENS_BY_ID[kind].get(id);
  if (!lens) return null;
  return (
    <Link href={HREF[kind]} onClick={() => preselect(kind, id)} className="link inline-flex min-h-11 items-center">
      {lens.label}
    </Link>
  );
}

/** For a returning visitor: their briefing at a glance. Rendered only in the browser, only with saved choices. */
export function ReturningBriefing() {
  const { prefs, hydrated } = usePreferences();
  const has = hydrated && (prefs.circumstances.length > 0 || prefs.professions.length > 0);
  const { state } = useBriefingIndex(has);
  const index = state.status === "ready" ? state.index : null;
  const rows = useMemo(() => {
    if (!index) return [];
    return (["circumstances", "professions"] as LensKind[])
      .filter((k) => prefs[k].length > 0)
      .map((kind) => {
        const m = matchLenses(index.bills, index.subjects, kind, prefs[kind]);
        return {
          kind,
          labels: prefs[kind].map((id) => LENS_BY_ID[kind].get(id)?.label).filter(Boolean) as string[],
          total: m.length,
          awaiting: awaitingFor(index.bills, index.subjects, kind, prefs[kind]),
        };
      });
  }, [index, prefs]);
  if (!has) return null;
  return (
    <section aria-labelledby="returning-heading" className="section-head space-y-3">
      <h2 id="returning-heading" className="type-section">
        Welcome back. Your briefings
      </h2>
      {state.status === "error" ? (
        <p className="text-sm text-ink-muted">Your briefings can’t be loaded right now. Your choices are still saved in this browser.</p>
      ) : (
        <ul className="grid gap-x-[var(--grid-gap)] md:grid-cols-2">
          {(["circumstances", "professions"] as LensKind[])
            .filter((k) => prefs[k].length > 0)
            .map((kind) => {
              const r = rows.find((x) => x.kind === kind);
              return (
                <li key={kind} className="space-y-1 border-t border-rule py-3">
                  <p className="type-label text-ink-muted">{kind === "circumstances" ? "My life" : "My profession"}</p>
                  <p className="font-medium">
                    {prefs[kind].map((id) => LENS_BY_ID[kind].get(id)?.label).join(" · ")}
                  </p>
                  <p className="meta text-ink-muted">
                    {r ? `${n(r.total)} ${r.total === 1 ? "bill" : "bills"} with impact analysis · ${n(r.awaiting)} related awaiting analysis` : "Preparing…"}
                  </p>
                  <p>
                    <Link href={HREF[kind]} className="link inline-flex min-h-11 items-center font-medium">
                      Open your {kind === "circumstances" ? "life" : "profession"} briefing
                    </Link>
                  </p>
                </li>
              );
            })}
        </ul>
      )}
    </section>
  );
}

/** Every circumstance or profession, with how many bills relate to it. Counts load in the browser. */
export function LensIndex({ kind }: { kind: LensKind }) {
  const { state } = useBriefingIndex();
  const index = state.status === "ready" ? state.index : null;
  const counts = useMemo(() => (index ? lensCounts(index.bills, index.subjects, kind) : null), [index, kind]);
  return (
    <ul className="border-t border-rule">
      {LENSES[kind].map((lens) => {
        const c = counts?.[lens.id];
        return (
          <li key={lens.id} className="flex items-baseline justify-between gap-4 border-b border-rule">
            <Link href={HREF[kind]} onClick={() => preselect(kind, lens.id)} className="link inline-flex min-h-11 items-center">
              {keepLastWordsTogether(lens.label)}
            </Link>
            <span className="meta shrink-0 text-right text-ink-muted">
              {!c ? (
                <span aria-hidden="true">—</span>
              ) : !lensHasGroups(lens) ? (
                "Not yet covered"
              ) : (
                <>
                  {n(c.qualified)}
                  <span className="sr-only"> {c.qualified === 1 ? "bill" : "bills"} with impact analysis</span>
                </>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
