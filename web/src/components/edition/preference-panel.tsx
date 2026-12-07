"use client";
// The preference panel: every part of life and every field of work as a category, the chosen category's options in
// one stable area beside them, and what's chosen in a tray that is always in view. Choosing takes effect at once:
// there is no form and nothing to submit. Choices stay in this browser (edition-preferences.ts).
import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { FACETS, INDUSTRIES, type Choice } from "@/lib/impact/choices";
import { cn } from "@/lib/utils";

type Category = {
  key: string;
  kind: "life" | "work";
  label: string;
  /** A field of work is itself a choice; its jobs are the options. */
  field: Choice | null;
  options: Choice[];
};

const LIFE: Category[] = FACETS.map((f) => ({ key: `life-${f.id}`, kind: "life", label: f.label, field: null, options: f.choices }));
const WORK: Category[] = INDUSTRIES.map((i) => ({
  key: `work-${i.choice.id}`,
  kind: "work",
  label: i.choice.label,
  field: i.choice,
  options: i.occupations,
}));
const ALL = [...LIFE, ...WORK];
const idsOf = (c: Category) => [...(c.field ? [c.field.id] : []), ...c.options.map((o) => o.id)];

const Check = () => (
  <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M2 6.5 4.75 9 10 3" />
  </svg>
);

export function PreferencePanel({
  chosen,
  remember,
  onToggle,
  onClear,
  onRemember,
  onEdit,
  folded,
}: {
  /** Choice objects, in the order chosen. */
  chosen: Choice[];
  remember: boolean;
  onToggle: (id: string) => void;
  onClear: () => void;
  onRemember: (on: boolean) => void;
  /** Called when an option is ticked or unticked in the categories (not when a token is removed). */
  onEdit: () => void;
  /** On narrow screens a returning visitor sees only the tray until they ask to change their interests. */
  folded: boolean;
}) {
  const uid = useId();
  const ids = new Set(chosen.map((c) => c.id));
  const count = (c: Category) => idsOf(c).filter((id) => ids.has(id)).length;
  // The category in view: the one last picked, else the first that holds a choice, else the first.
  const [picked, setPicked] = useState<string | null>(null);
  const active = picked ?? ALL.find((c) => count(c) > 0)?.key ?? LIFE[0].key;
  const stage = useRef<HTMLDivElement>(null);
  const tabs = useRef(new Map<string, HTMLButtonElement>());

  const show = (key: string, focus: boolean) => {
    setPicked(key);
    if (focus) tabs.current.get(key)?.focus();
  };
  // On a phone the options sit under both lists of categories: bring them into view if they are below the screen.
  const reveal = () =>
    requestAnimationFrame(() => {
      const el = stage.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.top > window.innerHeight - 96) {
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        el.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
      }
    });

  const toggle = (key: string, id: string) => {
    setPicked(key);
    onEdit();
    onToggle(id);
  };

  return (
    <div className="prefs col-span-full" data-folded={folded || undefined}>
      <div id="edition-chooser" className="prefs__body">
        <CategoryList title="Your life" uid={uid} list={LIFE} active={active} count={count} tabs={tabs} onShow={show} onPick={reveal} />
        <CategoryList title="Your work" uid={uid} list={WORK} active={active} count={count} tabs={tabs} onShow={show} onPick={reveal} />

        <div ref={stage} className="prefs__stage">
          {ALL.map((c) => (
            <div
              key={c.key}
              id={`${uid}-panel-${c.key}`}
              role="tabpanel"
              aria-labelledby={`${uid}-tab-${c.key}`}
              className="prefs__panel"
              data-active={c.key === active}
            >
              <fieldset className="min-w-0">
                <legend className="prefs__legend">
                  {c.label}
                  <span className="sr-only">{c.kind === "work" ? ", your work" : ", your life"}</span>
                </legend>
                <ul className="prefs__options">
                  {c.field && (
                    <li>
                      <Option choice={c.field} text="I work in this field" on={ids.has(c.field.id)} onToggle={(id) => toggle(c.key, id)} />
                    </li>
                  )}
                  {c.field && c.options.length > 0 && (
                    <li aria-hidden="true" className="prefs__sublabel">
                      Or choose your job
                    </li>
                  )}
                  {c.options.map((o) => (
                    <li key={o.id}>
                      <Option choice={o} on={ids.has(o.id)} onToggle={(id) => toggle(c.key, id)} />
                    </li>
                  ))}
                </ul>
                {c.field && c.options.length === 0 && (
                  <p className="prefs__note">We don’t list separate jobs in this field yet. Choosing the field covers all of them.</p>
                )}
              </fieldset>
            </div>
          ))}
        </div>
      </div>

      <Tray chosen={chosen} remember={remember} onToggle={onToggle} onClear={onClear} onRemember={onRemember} />
    </div>
  );
}

function CategoryList({
  title,
  uid,
  list,
  active,
  count,
  tabs,
  onShow,
  onPick,
}: {
  title: string;
  uid: string;
  list: Category[];
  active: string;
  count: (c: Category) => number;
  tabs: RefObject<Map<string, HTMLButtonElement>>;
  onShow: (key: string, focus: boolean) => void;
  onPick: () => void;
}) {
  const headingId = `${uid}-${list[0].kind}`;
  const here = list.some((c) => c.key === active);
  // Arrow keys move between categories and show each one; Tab leaves the list.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = list.findIndex((c) => c.key === (e.target as HTMLElement).dataset.key);
    if (i < 0) return;
    const next =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? (i + 1) % list.length
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? (i - 1 + list.length) % list.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? list.length - 1
              : null;
    if (next === null) return;
    e.preventDefault();
    onShow(list[next].key, true);
  };
  return (
    <div className={cn("prefs__group", `prefs__group--${list[0].kind}`)}>
      <h3 id={headingId} className="prefs__heading">
        {title}
      </h3>
      <div role="tablist" aria-labelledby={headingId} className="prefs__tabs" onKeyDown={onKeyDown}>
        {list.map((c, i) => {
          const n = count(c);
          const selected = c.key === active;
          return (
            <button
              key={c.key}
              ref={(el) => {
                if (el) tabs.current.set(c.key, el);
                else tabs.current.delete(c.key);
              }}
              type="button"
              role="tab"
              id={`${uid}-tab-${c.key}`}
              data-key={c.key}
              aria-selected={selected}
              aria-controls={`${uid}-panel-${c.key}`}
              tabIndex={selected || (!here && i === 0) ? 0 : -1}
              className="prefs__tab"
              onClick={() => {
                onShow(c.key, false);
                onPick();
              }}
            >
              <span>{c.label}</span>
              {n > 0 && " "}
              {n > 0 && (
                <span className="prefs__count">
                  {n}
                  <span className="sr-only"> chosen</span>
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Option({ choice, text, on, onToggle }: { choice: Choice; text?: string; on: boolean; onToggle: (id: string) => void }) {
  return (
    <label className="prefs__option">
      <input type="checkbox" checked={on} onChange={() => onToggle(choice.id)} />
      <span aria-hidden="true" className="prefs__mark">
        <Check />
      </span>
      <span>{text ?? choice.label}</span>
    </label>
  );
}

/** A job is named with its field, so "Nurse" reads as a job in health care. */
const tokenLabel = (c: Choice) => (c.parent ? `${c.label} (${c.groupLabel.toLowerCase()})` : c.label);

function Tray({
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
  return (
    <div className="prefs__tray">
      <div className="flex flex-wrap items-baseline gap-x-5">
        <h3 className="prefs__heading">
          Your choices
          {chosen.length > 0 && (
            <span className="ml-2 font-normal text-ink-muted tabular-nums">{chosen.length}</span>
          )}
        </h3>
        {chosen.length > 0 && (
          <button type="button" className="link min-h-11 text-sm" onClick={onClear}>
            Clear all
          </button>
        )}
      </div>
      {chosen.length === 0 ? (
        <p className="text-ink-muted">Nothing chosen yet. Bills that reach the most people are listed below.</p>
      ) : (
        <ul aria-label="What you chose" className="prefs__tokens">
          {chosen.map((c) => (
            <li key={c.id}>
              <button type="button" className="prefs__token" aria-label={`Remove ${tokenLabel(c)}`} onClick={() => onToggle(c.id)}>
                <span>{tokenLabel(c)}</span>
                <span aria-hidden="true" className="prefs__x">
                  ×
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="prefs__privacy">
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
          <input type="checkbox" checked={remember} onChange={(e) => onRemember(e.target.checked)} className="size-5 accent-[var(--ink)]" />
          Remember on this device
        </label>
        <p className="text-ink-muted">
          Nothing you choose is sent to us.{" "}
          <Link href="/transparency#personalization" className="link whitespace-nowrap">
            How this works
          </Link>
        </p>
      </div>
    </div>
  );
}
