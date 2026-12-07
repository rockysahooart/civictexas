"use client";
// Every interest is a checkbox in plain sight: tick one and the bills below change. No tabs, tray, folding or
// submit. Four areas with one structure (lib/impact/areas.ts): an area title, then named groups, each a list of
// options; a field's jobs are listed under it. Desktop sets the four areas in four equal columns (.prefs in
// globals.css). An option is just a checkbox and its words, with no box around it; a chosen one gets a quiet fill.
// Nothing is ticked on arrival. Choices stay in this page unless "Remember on this device" is ticked
// (edition-preferences.ts).
import Link from "next/link";
import { useId } from "react";
import { AREAS } from "@/lib/impact/areas";
import type { Choice } from "@/lib/impact/choices";

export function PreferenceRail({
  chosen,
  remember,
  onToggle,
  onClear,
  onRemember,
  coverage,
}: {
  chosen: Choice[];
  remember: boolean;
  onToggle: (id: string) => void;
  onClear: () => void;
  onRemember: (on: boolean) => void;
  /** The one statement of what has been analyzed so far, set under the options. */
  coverage?: React.ReactNode;
}) {
  const uid = useId();
  const ids = new Set(chosen.map((c) => c.id));

  const option = (c: Choice, job = false) => (
    <label className="prefs__option">
      <input type="checkbox" checked={ids.has(c.id)} onChange={() => onToggle(c.id)} />
      <span>
        {c.label}
        {job && <span className="sr-only"> ({c.groupLabel.toLowerCase()})</span>}
      </span>
    </label>
  );

  return (
    <div id="edition-chooser" className="prefs">
      {AREAS.map((area) => (
        <div key={area.id} role="group" aria-labelledby={`${uid}-${area.id}`} className={`prefs__area prefs__area--${area.id}`}>
          <h3 id={`${uid}-${area.id}`} className="prefs__title">
            {area.title}
          </h3>
          {area.groups.map((g) => (
            <div key={g.key} role="group" aria-labelledby={`${uid}-${area.id}-${g.key}`} className={`prefs__category prefs__category--${g.key}`}>
              <h4 id={`${uid}-${area.id}-${g.key}`} className="prefs__name">
                {g.label}
              </h4>
              <ul className="prefs__options">
                {g.options.map(({ choice, children }) => (
                  <li key={choice.id}>
                    {option(choice)}
                    {children.length > 0 && (
                      <ul className="prefs__options prefs__options--jobs">
                        {children.map((c) => (
                          <li key={c.id}>{option(c, true)}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ))}

      <div className="prefs__foot">
        <div className="prefs__controls">
          {chosen.length > 0 && (
            <button type="button" className="link min-h-6" onClick={onClear}>
              Clear all ({chosen.length})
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
