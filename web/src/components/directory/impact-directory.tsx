"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { StatusStamp } from "@/components/admin/status-stamp";
import { formatDate } from "@/lib/format";
import {
  CATEGORIES,
  LEVELS,
  LEVEL_BY_ID,
  POPULATIONS,
  POPULATION_BY_ID,
  coverageOf,
  explainMatch,
  matchBills,
  type ImpactIndex,
  type LevelId,
} from "@/lib/impact";
import { billSlug } from "@/lib/search-params";
import { keepLastWordsTogether } from "@/lib/typography";
import { cn } from "@/lib/utils";

const PAGE = 10;
const DEFAULT_LEVELS: LevelId[] = ["direct", "conditional", "indirect", "undetermined"];

type Scope = { session?: string | null; chamber?: string | null; status?: string | null; q?: string | null };

/**
 * "Who it affects": find bills by the groups of people they could apply to. Everything here runs in the browser.
 * Choices live only in this component's memory: they are not put in the address, stored, sent to the server or
 * counted. The index it reads is public and the same for every visitor.
 */
export function ImpactDirectory({ scope, children }: { scope: Scope; children: ReactNode }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [mode, setMode] = useState<"any" | "all">("any");
  const [levels, setLevels] = useState<LevelId[]>(DEFAULT_LEVELS);
  const [page, setPage] = useState(1);
  const [index, setIndex] = useState<ImpactIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const resultsRef = useRef<HTMLHeadingElement>(null);

  // Load the public index the first time the panel is opened.
  useEffect(() => {
    if (!open || index || failed) return;
    let cancelled = false;
    fetch("/api/impact-index")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: ImpactIndex) => !cancelled && setIndex(data))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [open, index, failed]);

  const scoped = useMemo(() => {
    if (!index) return [];
    const q = scope.q?.trim().toLowerCase();
    return index.bills.filter(
      (b) =>
        (!scope.session || b.session_id === scope.session) &&
        (!scope.chamber || b.chamber === scope.chamber) &&
        (!scope.status || b.status === scope.status) &&
        (!q || `${b.identifier} ${b.caption}`.toLowerCase().includes(q) || b.identifier.replace(" ", "").toLowerCase() === q.replace(/\s|\./g, "")),
    );
  }, [index, scope]);

  const matches = useMemo(
    () => matchBills(scoped, { populations: selected, mode, levels }),
    [scoped, selected, mode, levels],
  );
  const coverage = coverageOf(matches);
  const active = selected.length > 0;
  const pages = Math.max(1, Math.ceil(matches.length / PAGE));
  const shown = matches.slice((page - 1) * PAGE, page * PAGE);

  const toggle = (id: string) => {
    setPage(1);
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };
  const toggleLevel = (id: LevelId) => {
    setPage(1);
    setLevels((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  };
  const clear = () => {
    setSelected([]);
    setMode("any");
    setLevels(DEFAULT_LEVELS);
    setPage(1);
  };
  const goTo = (p: number) => {
    setPage(p);
    resultsRef.current?.focus();
  };
  const scopeNote = [
    scope.session && `session ${scope.session}`,
    scope.chamber && (scope.chamber === "house" ? "filed in the House" : "filed in the Senate"),
    scope.status && "the chosen status",
    scope.q && `“${scope.q}”`,
  ].filter(Boolean);

  return (
    <>
      {/* Directly under Filter and sort: the two ways to narrow the list are one group of ruled rows. */}
      <div className="grid-page -mt-[var(--space-group)]">
        <section
          aria-labelledby="impact-heading"
          className="directory-controls col-span-full border-y border-rule"
        >
          <details open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)} className="group">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
              <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span id="impact-heading" className="font-medium">
                  Find bills by who they’re relevant to
                  {active && (
                    <span className="ml-2 tabular-nums text-body font-normal">({selected.length} chosen)</span>
                  )}
                </span>
              </span>
              <svg aria-hidden="true" viewBox="0 0 14 14" className="size-3.5 shrink-0 group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M3.5 5.5 7 9l3.5-3.5" />
              </svg>
            </summary>

            <div className="space-y-[var(--space-stack)] pt-[var(--space-line)]">
              <p className="measure text-ink-muted">
                Choose any groups, even ones you&apos;re not in. Nothing is saved or sent. A match means a bill could
                apply to a group, not that it will change any one person&apos;s life.
              </p>

              <fieldset className="space-y-2">
                <legend className="filing-label mb-1">Groups</legend>
                <div className="gap-x-[var(--grid-gap)] md:columns-2 lg:columns-1 3xl:columns-2">
                  {CATEGORIES.map((c) => {
                    const members = POPULATIONS.filter((p) => p.category === c.id);
                    const count = members.filter((p) => selected.includes(p.id)).length;
                    return (
                      <details
                        key={c.id}
                        className="group/cat mb-2 break-inside-avoid border-t border-ink"
                        open={count > 0 || undefined}
                      >
                        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-body font-medium">
                          <span>
                            {c.label}
                            {count > 0 && <span className="ml-2 tabular-nums text-body font-normal">({count})</span>}
                          </span>
                          <svg aria-hidden="true" viewBox="0 0 14 14" className="size-3.5 shrink-0 group-open/cat:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.6">
                            <path d="M3.5 5.5 7 9l3.5-3.5" />
                          </svg>
                        </summary>
                        <ul className="space-y-0.5 pb-2">
                          {members.map((p) => (
                            <li key={p.id}>
                              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body">
                                <input
                                  type="checkbox"
                                  checked={selected.includes(p.id)}
                                  onChange={() => toggle(p.id)}
                                  className="size-5 shrink-0 accent-[var(--select)]"
                                />
                                {p.label}
                              </label>
                            </li>
                          ))}
                        </ul>
                      </details>
                    );
                  })}
                </div>
              </fieldset>

              <div className="grid gap-x-[var(--grid-gap)] gap-y-3 md:grid-cols-2 lg:grid-cols-1 3xl:grid-cols-2">
                <fieldset>
                  <legend className="filing-label mb-1">When you choose more than one group</legend>
                  {(
                    [
                      ["any", "Show bills for any of them"],
                      ["all", "Show only bills for all of them"],
                    ] as const
                  ).map(([value, label]) => (
                    <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 text-body">
                      <input
                        type="radio"
                        name="impact-mode"
                        value={value}
                        checked={mode === value}
                        onChange={() => {
                          setMode(value);
                          setPage(1);
                        }}
                        className="size-5 shrink-0 accent-[var(--select)]"
                      />
                      {label}
                    </label>
                  ))}
                </fieldset>
                <fieldset>
                  <legend className="filing-label mb-1">How it applies</legend>
                  {LEVELS.map((l) => (
                    <label key={l.id} className="flex min-h-11 cursor-pointer items-start gap-3 py-1.5 text-body">
                      <input
                        type="checkbox"
                        checked={levels.includes(l.id)}
                        onChange={() => toggleLevel(l.id)}
                        className="mt-0.5 size-5 shrink-0 accent-[var(--select)]"
                      />
                      <span>
                        <span className="font-medium">{l.label}.</span> {l.description}
                      </span>
                    </label>
                  ))}
                </fieldset>
              </div>

              {active && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <ul aria-label="Chosen groups" className="contents">
                    {selected.map((id) => (
                      <li key={id}>
                        <button
                          type="button"
                          onClick={() => toggle(id)}
                          className="inline-flex min-h-11 items-center gap-2 border border-folder-edge bg-folder px-3 text-body font-medium hover:bg-surface"
                        >
                          {POPULATION_BY_ID.get(id)?.label}
                          <span aria-hidden="true" className="tabular-nums">
                            ×
                          </span>
                          <span className="sr-only">(remove)</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <button type="button" onClick={clear} className="link inline-flex min-h-11 items-center px-2">
                    Clear all
                  </button>
                </div>
              )}
            </div>
          </details>
        </section>
      </div>

      {!active ? (
        children
      ) : (
        <section aria-labelledby="impact-results-heading" className="space-y-[var(--space-stack)]">
          <h2
            id="impact-results-heading"
            ref={resultsRef}
            tabIndex={-1}
            aria-live="polite"
            className="flex flex-wrap items-center gap-x-3 gap-y-2 text-heading font-medium focus:outline-none"
          >
            {!index
              ? failed
                ? "These bills couldn’t be loaded"
                : "Loading bills…"
              : matches.length === 0
                ? "No bills found for these groups"
                : `${matches.length.toLocaleString("en-US")} bill${matches.length === 1 ? "" : "s"} could apply`}
          </h2>

          {failed && (
            <p className="measure">
              Something went wrong on our side. Try again in a few minutes, or use the search above.
            </p>
          )}

          {index && (
            <div className="measure meta space-y-1 text-ink-muted">
              {matches.length > 0 && (
                <p>
                  {coverage.reviewed.toLocaleString("en-US")} analyzed ·{" "}
                  {coverage.unclassified.toLocaleString("en-US")} related by topic, not yet analyzed
                </p>
              )}
              {scopeNote.length > 0 && <p>Within your search: {scopeNote.join(", ")}.</p>}
            </div>
          )}

          {index && matches.length === 0 && (
            <div className="measure space-y-2">
              <p>
                We&apos;re still reviewing bills for {mode === "all" && selected.length > 1 ? "all of these groups together" : "these groups"}
                {levels.length < LEVELS.length ? " at the levels you chose" : ""}. Most bills haven&apos;t been
                analyzed yet, so a bill could still apply.
              </p>
              <ul className="ml-5 list-disc space-y-1">
                {mode === "all" && selected.length > 1 && (
                  <li>
                    <button type="button" className="link" onClick={() => setMode("any")}>
                      Show bills for any of these groups
                    </button>
                  </li>
                )}
                {!levels.includes("undetermined") && (
                  <li>
                    <button type="button" className="link" onClick={() => toggleLevel("undetermined")}>
                      Include bills not yet analyzed
                    </button>
                  </li>
                )}
                <li>
                  <button type="button" className="link" onClick={clear}>
                    Clear all groups
                  </button>
                </li>
              </ul>
            </div>
          )}

          {shown.length > 0 && (
            <ol data-register className="bill-index border-t-2 border-ink xl:grid-cols-2 3xl:grid-cols-3">
              {shown.map(({ bill, reasons }) => (
                <li
                  key={`${bill.session_id}-${bill.identifier}`}
                  className="group relative flex flex-col gap-[var(--space-line)] py-[var(--space-row)] after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-rule"
                >
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-[var(--space-line)]">
                    <h3 className="flex items-baseline gap-x-2 font-normal">
                      <Link
                        href={`/bills/${bill.session_id}/${billSlug(bill.bill_type, bill.bill_number)}`}
                        className="type-bill-number font-normal underline decoration-rule decoration-1 underline-offset-4 hover:decoration-ink"
                      >
                        {bill.identifier}
                        <span className="sr-only">, {bill.session_id} session</span>
                      </Link>
                      <span aria-hidden="true" className="meta text-ink-muted">
                        {bill.session_id}
                      </span>
                    </h3>
                    <p className="self-center">
                      <StatusStamp status={bill.status} />
                    </p>
                  </div>
                  <p className="measure type-official">
                    {keepLastWordsTogether(bill.caption)}
                  </p>
                  <dl className="measure space-y-2 text-body">
                    {reasons.map(({ population, evidence }) => (
                      <div key={population.id}>
                        <dt className="flex flex-wrap items-baseline gap-x-2 font-medium">
                          {population.label}
                          <span
                            className={cn(
                              "type-label",
                              evidence.level === "undetermined" ? "text-ink-muted" : "text-ink",
                            )}
                          >
                            {LEVEL_BY_ID.get(evidence.level)?.label}
                          </span>
                        </dt>
                        <dd>
                          {keepLastWordsTogether(explainMatch(population, evidence))}
                          {evidence.source === "reviewed" && evidence.condition && (
                            <span className="block text-ink-muted">Condition: {evidence.condition}</span>
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {bill.filed_date && <p className="meta text-ink-muted">Filed {formatDate(bill.filed_date)}</p>}
                </li>
              ))}
            </ol>
          )}

          {pages > 1 && (
            <nav aria-label="Pagination" className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pt-2 text-body">
              <span>
                {page > 1 && (
                  <button type="button" onClick={() => goTo(page - 1)} className="button button-secondary">
                    ← Previous
                  </button>
                )}
              </span>
              <span className="meta">
                Page {page} of {pages}
              </span>
              <span className="text-right">
                {page < pages && (
                  <button type="button" onClick={() => goTo(page + 1)} className="button button-secondary">
                    Next →
                  </button>
                )}
              </span>
            </nav>
          )}
        </section>
      )}
    </>
  );
}
