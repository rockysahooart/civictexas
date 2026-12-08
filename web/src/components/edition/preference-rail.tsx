"use client";
// What a visitor chooses, as four areas (lib/impact/areas.ts), each a disclosure with six to eight broad choices in
// plain sight once open. A field's jobs, or the three regions, are a smaller disclosure under their choice. Tick one
// and the bills beside (or, on phones, below) change at once: no tabs, tray, submit or results screen. An option is a
// checkbox and its words, with no box around it; a chosen one gets a quiet fill. Nothing is ticked on arrival.
// Choices stay in this page unless "Remember on this device" is ticked (edition-preferences.ts). What is stored and
// matched is always the granular choices (choices.ts); a broad choice stands for one or more of them.
import Link from "next/link";
import { useId, useState } from "react";
import { AREAS, chosenCount, isChosen, toggleOption, type AreaOption } from "@/lib/impact/areas";

export function PreferenceRail({
  chosen,
  remember,
  onSet,
  onToggle,
  onClear,
  onRemember,
  coverage,
}: {
  /** The granular choice ids. */
  chosen: string[];
  remember: boolean;
  /** Replace the choices: ticking a broad choice changes several at once. */
  onSet: (ids: string[]) => void;
  /** Tick or untick one refinement. */
  onToggle: (id: string) => void;
  onClear: () => void;
  onRemember: (on: boolean) => void;
  /** The one statement of what has been analyzed so far, set under the options. */
  coverage?: React.ReactNode;
}) {
  const uid = useId();
  const set = new Set(chosen);
  // The first area is open on arrival, so the choices are in view; the others are one click away.
  const [open, setOpen] = useState<Set<string>>(() => new Set([AREAS[0].id]));
  const total = AREAS.reduce((n, a) => n + chosenCount(a, set), 0);

  const broad = (o: AreaOption) => (
    <label className="prefs__option">
      <input type="checkbox" checked={isChosen(o, set)} onChange={() => onSet(toggleOption(o, chosen))} />
      <span>{o.label}</span>
    </label>
  );

  return (
    <div id="edition-chooser" className="prefs">
      {AREAS.map((area) => {
        const n = chosenCount(area, set);
        return (
          <details
            key={area.id}
            className={`prefs__area prefs__area--${area.id}`}
            open={open.has(area.id)}
            onToggle={(e) => {
              const isOpen = (e.currentTarget as HTMLDetailsElement).open;
              setOpen((prev) => {
                if (prev.has(area.id) === isOpen) return prev;
                const next = new Set(prev);
                if (isOpen) next.add(area.id);
                else next.delete(area.id);
                return next;
              });
            }}
          >
            <summary className="prefs__summary">
              <h3 id={`${uid}-${area.id}`} className="prefs__title">
                {area.title}
              </h3>
              {n > 0 && <span className="prefs__count">{n} chosen</span>}
            </summary>
            <div role="group" aria-labelledby={`${uid}-${area.id}`} className="prefs__panel">
              <ul className="prefs__options">
                {area.options.map((o) => {
                  const k = o.refinements.filter((r) => set.has(r.id)).length;
                  return (
                    <li key={o.key}>
                      {broad(o)}
                      {o.refinements.length > 0 && (
                        <details className="prefs__refine">
                          <summary>
                            {o.refineLabel}
                            {k > 0 && <span className="prefs__count">{k} chosen</span>}
                            <span className="sr-only"> in {o.label.toLowerCase()}</span>
                          </summary>
                          <ul className="prefs__options">
                            {o.refinements.map((r) => (
                              <li key={r.id}>
                                <label className="prefs__option">
                                  <input type="checkbox" checked={set.has(r.id)} onChange={() => onToggle(r.id)} />
                                  <span>{r.label}</span>
                                </label>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </details>
        );
      })}

      <div className="prefs__foot">
        <div className="prefs__controls">
          {total > 0 && (
            <button type="button" className="link min-h-6" onClick={onClear}>
              Clear all ({total})
            </button>
          )}
          <label className="flex min-h-6 cursor-pointer items-center gap-2">
            <input type="checkbox" checked={remember} onChange={(e) => onRemember(e.target.checked)} className="size-4 accent-[var(--select)]" />
            Remember on this device
          </label>
          <span className="text-ink-muted">
            Nothing you choose is sent to us.{" "}
            <Link href="/transparency#personalization" className="link whitespace-nowrap">
              How this works
            </Link>
          </span>
        </div>
        {coverage}
      </div>
    </div>
  );
}
