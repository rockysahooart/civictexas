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
  type Box,
  isPending,
  SEAT,
  type SeatStatus,
  chartWidthPercent,
  gridColumns,
  gridLayout,
  hemicycleLayout,
  orderSeats,
  seatCategory,
  tally,
} from "@/lib/legislature";
import { Legend, Mark, MarkDefs } from "./marks";

type Source = { label: string; url: string };

/** How a preview seat's standing reads in its label and details. */
export const STATUS_TEXT: Record<SeatStatus, string> = {
  continuing: "Continuing (term runs to 2029)",
  returning: "Re-elected",
  member_elect: "Member-elect",
  unconfirmed: "Result not confirmed",
  opening: "Expected to open",
};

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
  partySource = "Open States",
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
  /** Named after party and district in a seat's details; omitted (null) in a preview, where sources vary by seat. */
  partySource?: string | null;
}) {
  const seats = useMemo(() => orderSeats(input), [input]);
  const prefix = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [mode, setMode] = useState<SeatMode>(initialMode);
  const [selected, setSelected] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  /** Which diagram shows a keyboard focus ring (drawn in the SVG, above every seat). */
  const [focusRing, setFocusRing] = useState<"hemi" | "grid" | null>(null);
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
    if (isPending(s)) return `District ${s.district}, ${STATUS_TEXT[s.status!].toLowerCase()}`;
    const parts = [
      s.name,
      s.party ?? "party not matched",
      s.district ? `District ${s.district}` : "district not matched",
    ];
    const vote = s.choice ? `: ${CHOICE_LABELS[s.choice] ?? s.choice}` : "";
    const status = s.status ? `, ${STATUS_TEXT[s.status].toLowerCase()}` : "";
    return parts.join(", ") + status + vote;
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

  function renderSeats(points: { x: number; y: number }[], layout: "hemi" | "grid") {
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
          onFocus={(e) => {
            setActive(i);
            setFocusRing(e.currentTarget.matches(":focus-visible") ? layout : null);
            keepClear(e.currentTarget);
          }}
          onBlur={() => setFocusRing(null)}
          className="cursor-pointer outline-none"
        >
          <Mark prefix={ids} category={cat} x={p.x} y={p.y} r={SEAT.r} />
          {layout === "grid" && mode === "district" && s.district && (
            <text x={p.x} y={p.y + 1.3} textAnchor="middle" fontSize="3.4" fill="var(--ink-inverse)" aria-hidden="true">
              {s.district}
            </text>
          )}
          {/* Hit area: a full pitch, so neighbouring targets meet without overlapping. */}
          <circle cx={p.x} cy={p.y} r={SEAT.pitch / 2} fill="transparent" />
        </g>
      );
    });
  }

  /** Selection and focus rings, drawn after every seat so no neighbour paints over them. */
  function renderRings(points: { x: number; y: number }[], layout: "hemi" | "grid") {
    const sel = selected === null ? null : points[selected];
    const foc = focusRing === layout ? points[active] : null;
    return (
      <g aria-hidden="true" pointerEvents="none">
        {sel && (
          <circle data-ring="selected" cx={sel.x} cy={sel.y} r={SEAT.ringR} fill="none" stroke="var(--ink)" strokeWidth={SEAT.ringStroke} />
        )}
        {foc && (
          <circle data-ring="focus" cx={foc.x} cy={foc.y} r={SEAT.focusR} fill="none" stroke="var(--focus)" strokeWidth={SEAT.focusStroke} />
        )}
      </g>
    );
  }

  const vb = (b: Box) => `${b.x} ${b.y} ${b.width} ${b.height}`;

  const instructions = `${seats.length} seats. Tab to the diagram, use arrow keys to move between seats, and Enter to show details.`;

  return (
    <div className="max-w-3xl space-y-4 lg:max-w-none">
      {modes.length > 1 && (
        <div role="group" aria-label="Show seats by" data-viz-block="controls" className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-body text-ink-muted" aria-hidden="true">
            Show by
          </span>
          {modes.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className="min-h-11 border border-control px-3 text-body font-medium aria-pressed:border-select aria-pressed:bg-select aria-pressed:text-ink-inverse"
            >
              {SEAT_MODE_LABELS[m]}
            </button>
          ))}
        </div>
      )}

      <div data-viz-block="diagram" className="space-y-2">
        {/* Charts are sized against a fixed reference width, so seats match across chambers. */}
        <div className="mx-auto hidden w-full max-w-3xl sm:block lg:max-w-4xl">
        <svg
          ref={wide}
          viewBox={vb(hemi.viewBox)}
          role="group"
          aria-label={`${label}. ${instructions}`}
          className="mx-auto block h-auto"
          style={{ width: `${chartWidthPercent(hemi.viewBox, "hemi")}%` }}
        >
          <MarkDefs prefix={`${prefix}-hemi`} categories={categories} />
          {hemi.baseline !== undefined && (
            <line x1={SEAT.margin - SEAT.r} y1={hemi.baseline} x2={hemi.viewBox.width - SEAT.margin + SEAT.r} y2={hemi.baseline} stroke="var(--rule)" strokeWidth="0.4" />
          )}
          {renderSeats(hemi.points, "hemi")}
          {renderRings(hemi.points, "hemi")}
        </svg>
        </div>
        <svg
          ref={narrow}
          viewBox={vb(grid.viewBox)}
          role="group"
          aria-label={`${label}. ${instructions}`}
          className="mx-auto block h-auto max-w-md sm:hidden"
          style={{ width: `${chartWidthPercent(grid.viewBox, "grid")}%` }}
        >
          <MarkDefs prefix={`${prefix}-grid`} categories={categories} />
          {renderSeats(grid.points, "grid")}
          {renderRings(grid.points, "grid")}
        </svg>
        <p className="text-body text-ink-muted">
          Conceptual arrangement grouped by party, then district. Not the chamber&apos;s seating chart.
        </p>
      </div>

      <Legend prefix={prefix} items={counts} title={`Key · ${SEAT_MODE_LABELS[mode]}`} />

      <div
        ref={readout}
        data-viz-block="readout"
        aria-live="polite"
        className="sticky bottom-0 z-10 -mx-3 max-h-[40svh] overflow-y-auto border-t border-ink bg-paper px-3 py-2 sm:static sm:mx-0 sm:max-h-none sm:overflow-visible sm:rounded-[var(--radius-md)] sm:border-0 sm:bg-surface-sunken"
      >
        {current ? (
          <div className="space-y-1">
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium">
                {!current.hasRecord ? "Seat with no member record" : isPending(current) ? `District ${current.district}: not yet known` : current.name}
              </p>
              <button type="button" onClick={() => setSelected(null)} className="button button-secondary min-h-11 px-3 text-body">
                Close<span className="sr-only"> seat details</span>
              </button>
            </div>
            {current.hasRecord ? (
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-body">
                {current.status && (
                  <>
                    <dt className="text-ink-muted">Status</dt>
                    <dd className="font-medium">{STATUS_TEXT[current.status]}</dd>
                  </>
                )}
                {!isPending(current) && (
                  <>
                    <dt className="text-ink-muted">Party</dt>
                    <dd>{current.party ? `${current.party}${partySource ? ` (${partySource})` : ""}` : "Not matched"}</dd>
                  </>
                )}
                <dt className="text-ink-muted">District</dt>
                <dd>{current.district ? `District ${current.district}${partySource ? ` (${partySource})` : ""}` : "Not matched"}</dd>
                <dt className="text-ink-muted">Chamber</dt>
                <dd>{CHAMBER_NAMES[chamber]}</dd>
                <dt className="text-ink-muted">Session</dt>
                <dd>{sessionLabel}</dd>
                {current.previous !== undefined && (
                  <>
                    <dt className="text-ink-muted">Held now by</dt>
                    <dd>
                      {current.previous
                        ? `${current.previous.name}${current.previous.party ? ` (${current.previous.party})` : ""}`
                        : "No record in our data"}
                    </dd>
                  </>
                )}
                {current.note && (
                  <>
                    <dt className="text-ink-muted">Note</dt>
                    <dd>{current.note}</dd>
                  </>
                )}
                {current.choice && (
                  <>
                    <dt className="text-ink-muted">Recorded vote</dt>
                    <dd className="font-medium">{CHOICE_LABELS[current.choice] ?? current.choice}</dd>
                  </>
                )}
              </dl>
            ) : (
              <p className="text-body">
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
          <p className="caption-aside text-body text-ink-muted">Select a seat to see the member{voteSource ? " and their recorded vote" : ""}.</p>
        )}
      </div>
    </div>
  );
}
