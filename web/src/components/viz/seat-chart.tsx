"use client";

import { useId, useMemo, useRef, useState } from "react";
import { CHOICE_LABELS } from "@/lib/members";
import {
  CHAMBER_NAMES,
  type Chamber,
  type Seat,
  type SeatMode,
  SEAT_MODE_LABELS,
  categoriesFor,
  gridColumns,
  gridLayout,
  hemicycleLayout,
  orderSeats,
  seatCategory,
  tally,
} from "@/lib/legislature";
import { Legend, Mark, MarkDefs } from "./marks";

type Source = { label: string; url: string };

/**
 * Seats as marks in a conceptual semicircle (wider screens) or a compact grid
 * (phones). Seats are selectable by pointer, touch or keyboard (one tab stop,
 * arrow keys between seats). The selected seat stays selected when the display
 * mode changes. A text list of every member sits beside each figure, so no one
 * has to use the graphic.
 */
export function SeatChart({
  seats: input,
  chamber,
  sessionLabel,
  modes,
  initialMode,
  label,
  voteSource,
  memberSource,
}: {
  seats: Seat[];
  chamber: Chamber;
  sessionLabel: string;
  modes: SeatMode[];
  initialMode: SeatMode;
  /** Accessible name of the diagram, e.g. "House record vote RV#303". */
  label: string;
  /** Where each recorded vote comes from (vote figures only). */
  voteSource?: Source;
  memberSource: Source;
}) {
  const seats = useMemo(() => orderSeats(input), [input]);
  const prefix = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [mode, setMode] = useState<SeatMode>(initialMode);
  const [selected, setSelected] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const wide = useRef<SVGSVGElement>(null);
  const narrow = useRef<SVGSVGElement>(null);
  const readout = useRef<HTMLDivElement>(null);

  const categories = categoriesFor(mode);
  const byKey = new Map(categories.map((c) => [c.key, c]));
  const hemi = useMemo(() => hemicycleLayout(seats.length), [seats.length]);
  const cols = gridColumns(seats.length);
  const grid = useMemo(() => gridLayout(seats.length, cols), [seats.length, cols]);
  const counts = tally(seats, mode);
  const current = selected === null ? null : seats[selected];

  function seatLabel(s: Seat): string {
    if (!s.hasRecord) return "Seat with no member record";
    const parts = [
      s.name,
      s.party ?? "party not matched",
      s.district ? `District ${s.district}` : "district not matched",
    ];
    const vote = s.choice ? `: ${CHOICE_LABELS[s.choice] ?? s.choice}` : "";
    return parts.join(", ") + vote;
  }

  /**
   * Keep a focused seat clear of the sticky masthead and of the sticky seat
   * readout at the bottom of small screens (WCAG 2.4.11). Browsers don't scroll
   * SVG elements into view on focus, and wouldn't know about the readout.
   */
  function keepClear(el: Element) {
    const b = el.getBoundingClientRect();
    const panel = readout.current?.getBoundingClientRect();
    const bottomLimit = panel && readout.current && getComputedStyle(readout.current).position === "sticky" ? Math.min(panel.top, innerHeight) : innerHeight;
    const topLimit = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const behavior: ScrollBehavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    if (b.bottom > bottomLimit - 8) scrollBy({ top: b.bottom - bottomLimit + 24, behavior });
    else if (b.top < topLimit + 8) scrollBy({ top: b.top - topLimit - 24, behavior });
  }

  function move(to: number, svg: SVGSVGElement | null) {
    const next = Math.max(0, Math.min(seats.length - 1, to));
    setActive(next);
    svg?.querySelector<SVGGElement>(`[data-seat="${next}"]`)?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent<SVGGElement>, i: number, layout: "hemi" | "grid") {
    const svg = e.currentTarget.ownerSVGElement;
    const step = layout === "grid" ? cols : 1;
    const keys: Record<string, number> = {
      ArrowRight: i + 1,
      ArrowLeft: i - 1,
      ArrowDown: i + step,
      ArrowUp: i - step,
      Home: 0,
      End: seats.length - 1,
    };
    if (e.key in keys) {
      e.preventDefault();
      move(keys[e.key], svg);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setSelected(selected === i ? null : i);
    } else if (e.key === "Escape") {
      setSelected(null);
    }
  }

  function renderSeats(points: { x: number; y: number }[], r: number, layout: "hemi" | "grid") {
    // Each SVG has its own pattern ids: a pattern inside a hidden SVG doesn't paint.
    const ids = `${prefix}-${layout}`;
    return seats.map((s, i) => {
      const cat = byKey.get(seatCategory(s, mode))!;
      const p = points[i];
      return (
        <g
          key={s.key}
          data-seat={i}
          role="button"
          tabIndex={i === active ? 0 : -1}
          aria-label={seatLabel(s)}
          aria-pressed={selected === i}
          onClick={() => {
            setActive(i);
            setSelected(selected === i ? null : i);
          }}
          onKeyDown={(e) => onKeyDown(e, i, layout)}
          onFocus={(e) => keepClear(e.currentTarget)}
          className="cursor-pointer focus-visible:outline-[3px] focus-visible:outline-offset-1 focus-visible:outline-ink focus-visible:outline-solid"
        >
          <Mark prefix={ids} category={cat} x={p.x} y={p.y} r={r} selected={selected === i} />
          {layout === "grid" && mode === "district" && s.district && (
            <text x={p.x} y={p.y + 1.3} textAnchor="middle" fontSize="3.4" fill="var(--ink-inverse)" aria-hidden="true">
              {s.district}
            </text>
          )}
          {/* Generous invisible hit area, and the keyboard focus ring. */}
          <circle cx={p.x} cy={p.y} r={layout === "grid" ? 5 : r * 1.25} fill="transparent" stroke="transparent" strokeWidth={0.8} />
        </g>
      );
    });
  }

  const instructions = `${seats.length} seats. Tab to the diagram, use arrow keys to move between seats, and Enter to show details.`;

  return (
    <div className="space-y-3">
      {modes.length > 1 && (
        <div role="group" aria-label="Show seats by" className="flex flex-wrap items-center gap-1.5">
          <span className="filing-label mr-1 text-ink-muted" aria-hidden="true">
            Show by
          </span>
          {modes.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className="min-h-11 border border-control px-3 text-sm font-semibold aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-ink-inverse"
            >
              {SEAT_MODE_LABELS[m]}
            </button>
          ))}
        </div>
      )}

      <div>
        <svg
          ref={wide}
          viewBox="0 0 200 108"
          role="group"
          aria-label={`${label}. ${instructions}`}
          className="mx-auto hidden w-full max-w-2xl sm:block"
        >
          <MarkDefs prefix={`${prefix}-hemi`} categories={categories} />
          <line x1="2" y1="104" x2="198" y2="104" stroke="var(--rule)" strokeWidth="0.4" />
          {renderSeats(hemi.points, hemi.r, "hemi")}
        </svg>
        <svg
          ref={narrow}
          viewBox={`-1 -1 ${grid.width + 2} ${grid.height + 2}`}
          role="group"
          aria-label={`${label}. ${instructions}`}
          className="block w-full sm:hidden"
        >
          <MarkDefs prefix={`${prefix}-grid`} categories={categories} />
          {renderSeats(grid.points, 3.9, "grid")}
        </svg>
        <p className="meta mt-1 text-ink-muted">
          Conceptual arrangement grouped by party, then district. Not the chamber&apos;s seating chart.
        </p>
      </div>

      <Legend prefix={prefix} items={counts} title={`Key · ${SEAT_MODE_LABELS[mode]}`} />

      <div
        ref={readout}
        aria-live="polite"
        className="sticky bottom-0 z-10 -mx-3 border-t-2 border-ink bg-paper px-3 py-2 sm:static sm:mx-0 sm:border sm:border-rule"
      >
        {current ? (
          <div className="space-y-1">
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold">{current.hasRecord ? current.name : "Seat with no member record"}</p>
              <button type="button" onClick={() => setSelected(null)} className="button button-secondary min-h-11 px-3 text-sm">
                Close<span className="sr-only"> seat details</span>
              </button>
            </div>
            {current.hasRecord ? (
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-sm">
                <dt className="text-ink-muted">Party</dt>
                <dd>{current.party ? `${current.party} (Open States)` : "Not matched"}</dd>
                <dt className="text-ink-muted">District</dt>
                <dd>{current.district ? `District ${current.district} (Open States)` : "Not matched"}</dd>
                <dt className="text-ink-muted">Chamber</dt>
                <dd>{CHAMBER_NAMES[chamber]}</dd>
                <dt className="text-ink-muted">Session</dt>
                <dd>{sessionLabel}</dd>
                {current.choice && (
                  <>
                    <dt className="text-ink-muted">Recorded vote</dt>
                    <dd className="font-semibold">{CHOICE_LABELS[current.choice] ?? current.choice}</dd>
                  </>
                )}
              </dl>
            ) : (
              <p className="text-sm">
                We have no member record for this seat. That doesn&apos;t mean the seat was vacant: a member may not have
                been matched, or may have joined or left during the session.
              </p>
            )}
            <p className="meta text-ink-muted">
              {voteSource && current.choice ? (
                <>
                  Vote:{" "}
                  <a href={voteSource.url} className="link">
                    {voteSource.label}
                  </a>
                  {" · "}
                </>
              ) : null}
              Party and district:{" "}
              <a href={memberSource.url} className="link">
                {memberSource.label}
              </a>
            </p>
          </div>
        ) : (
          <p className="text-sm text-ink-muted">Select a seat to see the member{voteSource ? " and their recorded vote" : ""}.</p>
        )}
      </div>
    </div>
  );
}
