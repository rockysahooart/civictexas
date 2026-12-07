"use client";
// Every interest is a checkbox in plain sight, the way All bills shows its filters beside its results: tick one and
// the bills change. No tabs, tray, folding or submit. Three related sections, one structure: a section title, then
// named categories, each a list of options set in equal newspaper columns (.prefs in globals.css). An option is
// just a checkbox and its words, with no box around it; a chosen one gets a quiet fill.
// Choices stay in this browser (edition-preferences.ts).
import Link from "next/link";
import { useId } from "react";
import { FACETS, INDUSTRIES, type Choice } from "@/lib/impact/choices";

const FIELDS = INDUSTRIES.map((i) => i.choice);
const JOB_GROUPS = INDUSTRIES.filter((i) => i.occupations.length > 0).map((i) => ({
  id: i.choice.id,
  label: i.choice.label,
  choices: i.occupations,
}));

export function PreferenceRail({
  chosen,
  remember,
  onToggle,
  onClear,
  onRemember,
}: {
  chosen: Choice[];
  remember: boolean;
  onToggle: (id: string) => void;
  onClear: () => void;
  onRemember: (on: boolean) => void;
}) {
  const uid = useId();
  const ids = new Set(chosen.map((c) => c.id));

  const options = (list: Choice[], jobs = false) => (
    <ul className="prefs__options">
      {list.map((c) => (
        <li key={c.id}>
          <label className="prefs__option">
            <input type="checkbox" checked={ids.has(c.id)} onChange={() => onToggle(c.id)} />
            <span>
              {c.label}
              {jobs && <span className="sr-only"> ({c.groupLabel.toLowerCase()})</span>}
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
  const category = (key: string, label: string, list: Choice[], jobs = false) => (
    <div key={key} role="group" aria-labelledby={`${uid}-${key}`} className="prefs__category">
      <h4 id={`${uid}-${key}`} className="prefs__name">
        {label}
      </h4>
      {options(list, jobs)}
    </div>
  );
  const section = (key: string, title: string, body: React.ReactNode) => (
    <div role="group" aria-labelledby={`${uid}-${key}`} className={`prefs__part prefs__part--${key}`}>
      <h3 id={`${uid}-${key}`} className="prefs__title">
        {title}
      </h3>
      {body}
    </div>
  );

  return (
    <div id="edition-chooser" className="prefs">
      {section("life", "Your life", <div className="prefs__columns">{FACETS.map((f) => category(f.id, f.label, f.choices))}</div>)}
      {section("industry", "Your industry", <div className="prefs__columns prefs__columns--flat">{options(FIELDS)}</div>)}
      {section("job", "Your job", <div className="prefs__columns">{JOB_GROUPS.map((g) => category(`job-${g.id}`, g.label, g.choices, true))}</div>)}

      <div className="prefs__foot">
        {chosen.length > 0 && (
          <button type="button" className="link min-h-6" onClick={onClear}>
            Clear all ({chosen.length})
          </button>
        )}
        <label className="flex min-h-6 cursor-pointer items-center gap-2">
          <input type="checkbox" checked={remember} onChange={(e) => onRemember(e.target.checked)} className="size-4 accent-[var(--ink)]" />
          Remember on this device
        </label>
        <span className="text-ink-muted">
          Nothing you choose is sent to us.{" "}
          <Link href="/transparency#personalization" className="link whitespace-nowrap">
            How this works
          </Link>
        </span>
      </div>
    </div>
  );
}
