"use client";
// For you, as one component: open a category, tick what applies, and the bills it finds appear under the choices in
// the same panel (beside them from desktop up). No submit step, no separate results section, no jump.
//
//   - Four categories (lib/impact/areas.ts), one open at a time. Choices persist when a category closes.
//   - Ticking updates the bills at once. A circumstance shows as chosen by its ticked box, a light-blue fill and a
//     medium-weight label, never by colour alone. A field's jobs and the regions appear under their circumstance once
//     it is ticked: a refinement, not a second accordion.
//   - The bills under a category are the ones its ticked circumstances find, and the heading names those
//     circumstances. With nothing ticked there, the category's bills in general, labelled as such. With every category
//     closed, everything chosen together.
//   - Four bills first; "Show more" adds six in place and moves focus to the first new one.
//   - Choices are kept in this browser only (edition-preferences.ts) and matched here; nothing about them is sent.
//     The view (which category is open, how many bills are shown, where the reader was) is kept in this module's
//     memory for the tab, never in storage or the address, so Back from a bill returns to the same place.
import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { KeepTogether } from "@/components/keep-together";
import { STANDING_LABELS, legalStanding } from "@/lib/help/status-guidance";
import { AREAS, areaIds, isOn, shownCount, toggleShown, type Area, type AreaOption } from "@/lib/impact/areas";
import { reasonText } from "@/lib/impact/choices";
import { matchChoices, type EditionMatch } from "@/lib/impact/edition";
import { useEdition } from "@/lib/impact/use-edition";
import { useEditionPrefs } from "@/lib/edition-preferences";
import { keepLastWordsTogether } from "@/lib/typography";
import { Coverage } from "./personal-edition";
import { billHref } from "./story";

/** Bills shown at first, and how many more each "Show more" adds: even, so the two columns from desktop up fill. */
const FIRST = 4;
const MORE = 6;
/** The results of every choice together, shown when no category is open. */
const ALL = "all";

/* ---- The view, kept for the tab --------------------------------------------------------------------------------- */

type Back = { y: number; bill: string };
const view: { open: string | null; shown: Record<string, number>; back: Back | null; touched: boolean } = {
  open: AREAS[0].id,
  shown: {},
  back: null,
  // Whether the reader has opened or closed a category in this tab; until then the first category with a remembered
  // choice opens, so a returning visitor sees their bills first.
  touched: false,
};
/** Keep part of the view for the tab. */
const keep = (patch: Partial<typeof view>) => Object.assign(view, patch);

// Whether this page was reached with Back or Forward: only then is the reader's place restored.
let poppedAt = 0;
if (typeof window !== "undefined") window.addEventListener("popstate", () => (poppedAt = Date.now()));

/** The id of the discovery section's heading, where the introduction's button takes the reader. */
export const DISCOVER_HEADING = "your-edition-heading";

/** Open the first category if none is open; used by the introduction's button before it moves to the section. */
export function openDiscovery() {
  window.dispatchEvent(new Event("texcivic:discover"));
}

const keyOf = (m: EditionMatch) => `${m.bill.session_id}-${m.bill.identifier}`;

/** The reviewed reason's first sentence: one short line of why, in the summary's own words. */
function firstSentence(text: string): string {
  const [first] = text.split(/(?<=[.;])\s+(?=[A-Z])/);
  return first.length >= 24 ? first.replace(/;$/, ".") : text;
}

/* ---- The component ---------------------------------------------------------------------------------------------- */

export function Discovery({ held, analyzed }: { held: number; analyzed: number }) {
  const { prefs, hydrated, toggle, setChoices, setRemember, reset } = useEditionPrefs();
  const chosen = useMemo(() => (hydrated ? prefs.choices : []), [hydrated, prefs.choices]);
  const set = useMemo(() => new Set(chosen), [chosen]);
  const { state, retry } = useEdition();
  const data = state.status === "ready" ? state.data : null;
  const uid = useId();

  // Until the reader opens or closes a category in this tab, a returning visitor's first category with a remembered
  // choice is open, so their bills come first; it sits below the introduction, so nothing in the first screen moves.
  const [picked, setPicked] = useState<{ open: string | null } | null>(view.touched ? { open: view.open } : null);
  const remembered = AREAS.find((a) => areaIds(a).some((id) => set.has(id)))?.id;
  const open = picked ? picked.open : (remembered ?? AREAS[0].id);
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  });
  const setOpen = useCallback((id: string | null) => {
    keep({ open: id, touched: true });
    setPicked({ open: id });
  }, []);

  const [shown, setShownState] = useState<Record<string, number>>(view.shown);
  const showMore = (scope: string) => {
    const next = { ...shown, [scope]: (shown[scope] ?? FIRST) + MORE };
    keep({ shown: next });
    setShownState(next);
  };

  // The introduction's button: open the first category if none is.
  useEffect(() => {
    const onDiscover = () => setOpen(openRef.current ?? AREAS[0].id);
    window.addEventListener("texcivic:discover", onDiscover);
    return () => window.removeEventListener("texcivic:discover", onDiscover);
  }, [setOpen]);

  // What each scope finds: a category's ticked circumstances, or with none ticked its bills in general; and, for no
  // open category, every choice together.
  const results = useMemo(() => {
    const out = new Map<string, { matches: EditionMatch[]; personal: boolean }>();
    if (!data) return out;
    for (const area of AREAS) {
      const mine = areaIds(area).filter((id) => set.has(id));
      out.set(area.id, mine.length > 0 ? { matches: matchChoices(data.bills, mine), personal: true } : { matches: matchChoices(data.bills, areaIds(area)), personal: false });
    }
    out.set(ALL, { matches: matchChoices(data.bills, chosen), personal: true });
    return out;
  }, [data, set, chosen]);

  // Announce what the choices found when the reader changes them, never on arrival.
  const [changed, setChanged] = useState(false);
  const announcement = (() => {
    const r = results.get(open ?? ALL);
    if (!changed || !r) return "";
    const n = r.matches.length;
    const area = AREAS.find((a) => a.id === open);
    const where = area ? ` in ${area.title.replace("&", "and")}` : "";
    return r.personal
      ? `${n.toLocaleString("en-US")} ${n === 1 ? "bill" : "bills"} for what you chose${where}.`
      : `Nothing chosen${where}. Showing its bills in general.`;
  })();
  const onSet = (ids: string[]) => {
    setChanged(true);
    setChoices(ids);
  };
  const onToggle = (id: string) => {
    setChanged(true);
    toggle(id);
  };

  // Back from a bill: the same category, the same bills shown, the same place on the page, and focus on the bill.
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || !data) return;
    restored.current = true;
    const back = view.back;
    keep({ back: null });
    if (!back || Date.now() - poppedAt > 3000) return;
    window.scrollTo({ top: back.y, behavior: "instant" });
    const link = document.querySelector<HTMLElement>(`[data-bill="${CSS.escape(back.bill)}"] .preview__link`);
    link?.focus({ preventScroll: true });
  }, [data]);
  const remember = (bill: string) => keep({ back: { y: window.scrollY, bill } });

  const resultsFor = (scope: string, area: Area | null, level: 3 | 4) => (
    <Results
      key={scope}
      scope={scope}
      area={area}
      level={level}
      chosen={set}
      state={state.status}
      retry={retry}
      found={results.get(scope) ?? null}
      shown={shown[scope] ?? FIRST}
      onMore={() => showMore(scope)}
      onOpen={remember}
    />
  );

  return (
    <section aria-labelledby={DISCOVER_HEADING} id="your-edition" className="discover">
      <div className="discover__head">
        <h2 id={DISCOVER_HEADING} tabIndex={-1} className="type-pillar">
          What applies to you?
        </h2>
        <p className="text-ink-muted">{keepLastWordsTogether("Choose any. Bills appear as you choose.")}</p>
      </div>

      <div className="discover__body">
        {AREAS.map((area) => {
          const isOpen = open === area.id;
          const n = shownCount(area, set);
          const panel = `${uid}-${area.id}-panel`;
          return (
            <div key={area.id} className="discover__cat" data-open={isOpen || undefined}>
              <h3 className="discover__cat-head">
                <button
                  type="button"
                  className="discover__toggle"
                  aria-expanded={isOpen}
                  aria-controls={panel}
                  onClick={() => setOpen(isOpen ? null : area.id)}
                >
                  <span className="discover__cat-title">{area.title}</span>
                  {n > 0 && <span className="discover__count">{n} chosen</span>}
                </button>
              </h3>
              <div id={panel} className="discover__panel" hidden={!isOpen}>
                <div role="group" aria-label={area.title} className="discover__options">
                  <ul>
                    {area.options.map((o) => (
                      <Circumstance key={o.key} option={o} chosen={set} all={chosen} onSet={onSet} onToggle={onToggle} />
                    ))}
                  </ul>
                </div>
                {isOpen && resultsFor(area.id, area, 4)}
              </div>
            </div>
          );
        })}

        {open === null && chosen.length > 0 && resultsFor(ALL, null, 3)}

        <div className="discover__foot">
          <div className="discover__controls">
            {chosen.length > 0 && (
              <button
                type="button"
                className="link discover__clear"
                onClick={() => {
                  setChanged(true);
                  reset();
                }}
              >
                Clear all ({AREAS.reduce((n, a) => n + shownCount(a, set), 0)})
              </button>
            )}
            <label className="discover__remember">
              <input type="checkbox" checked={prefs.remember} onChange={(e) => setRemember(e.target.checked)} />
              Remember on this device
            </label>
          </div>
          <p className="text-ink-muted">
            {keepLastWordsTogether("Nothing you choose leaves this browser.")}{" "}
            <Link href="/transparency#personalization" className="link whitespace-nowrap">
              How this works
            </Link>
          </p>
          <details className="disclosure discover__about">
            <summary>About these results</summary>
            <Coverage held={held} analyzed={analyzed} chosen={chosen} ready={Boolean(data)} />
          </details>
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
    </section>
  );
}

/* ---- One circumstance ------------------------------------------------------------------------------------------- */

function Circumstance({
  option,
  chosen,
  all,
  onSet,
  onToggle,
}: {
  option: AreaOption;
  chosen: ReadonlySet<string>;
  all: string[];
  onSet: (ids: string[]) => void;
  onToggle: (id: string) => void;
}) {
  const on = isOn(option, chosen);
  const id = useId();
  return (
    <li>
      <label className="discover__option">
        <input type="checkbox" checked={on} onChange={() => onSet(toggleShown(option, all))} />
        <span>{option.label}</span>
      </label>
      {on && option.refinements.length > 0 && (
        <div role="group" aria-labelledby={id} className="discover__refine">
          <p id={id} className="text-ink-muted">
            {option.refineLabel} (optional)
          </p>
          <ul>
            {option.refinements.map((r) => (
              <li key={r.id}>
                <label className="discover__option">
                  <input type="checkbox" checked={chosen.has(r.id)} onChange={() => onToggle(r.id)} />
                  <span>{r.label}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

/* ---- What the choices find -------------------------------------------------------------------------------------- */

function Results({
  scope,
  area,
  level,
  chosen,
  state,
  retry,
  found,
  shown,
  onMore,
  onOpen,
}: {
  scope: string;
  area: Area | null;
  level: 3 | 4;
  chosen: ReadonlySet<string>;
  state: "loading" | "error" | "ready";
  retry: () => void;
  found: { matches: EditionMatch[]; personal: boolean } | null;
  shown: number;
  onMore: () => void;
  onOpen: (bill: string) => void;
}) {
  const H = `h${level}` as "h3" | "h4";
  const Item = `h${level + 1}` as "h4" | "h5";
  const list = useRef<HTMLUListElement>(null);
  const before = useRef<number | null>(null);
  const headingId = `results-${scope}`;

  // After "Show more", focus the first new bill, so keyboard and screen-reader users continue where the list grew.
  useEffect(() => {
    if (before.current === null || !list.current) return;
    const link = list.current.querySelectorAll<HTMLElement>(".preview__link")[before.current];
    before.current = null;
    link?.focus();
  }, [shown]);

  // The circumstances that produced these bills, as the reader ticked them.
  const sources = (area ? [area] : AREAS).flatMap((a) =>
    a.options.filter((o) => isOn(o, chosen)).map((o) => {
      const jobs = o.refinements.filter((r) => chosen.has(r.id) && !o.ids.includes(r.id));
      return jobs.length > 0 ? `${o.label} (${jobs.map((j) => j.label.toLowerCase()).join(", ")})` : o.label;
    }),
  );

  let body: React.ReactNode;
  if (state === "error" && !found) {
    body = (
      <div role="alert" className="space-y-2">
        <p>{keepLastWordsTogether("The bills couldn’t be loaded. Your choices are still here.")}</p>
        <button type="button" className="button button-secondary" onClick={retry}>
          Try again
        </button>
      </div>
    );
  } else if (!found) {
    body = (
      <p role="status" className="text-ink-muted">
        Finding bills…
      </p>
    );
  } else if (found.matches.length === 0) {
    body = (
      <p className="measure">
        {keepLastWordsTogether("We haven’t analyzed a bill on this yet.")}{" "}
        <Link href="/awaiting-impact-analysis" className="link whitespace-nowrap">
          Bills not yet analyzed
        </Link>
      </p>
    );
  } else {
    const items = found.matches.slice(0, shown);
    const left = found.matches.length - items.length;
    body = (
      <>
        <ul ref={list} className="discover__list">
          {items.map((m) => (
            <Preview key={keyOf(m)} match={m} personal={found.personal} heading={Item} onOpen={onOpen} />
          ))}
        </ul>
        {left > 0 && (
          <p>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => {
                before.current = items.length;
                onMore();
              }}
            >
              Show {Math.min(MORE, left)} more
              <span className="sr-only"> bills, {left.toLocaleString("en-US")} not shown yet</span>
            </button>
          </p>
        )}
      </>
    );
  }

  const n = found?.matches.length ?? null;
  const count = n === null ? null : `${n.toLocaleString("en-US")} ${n === 1 ? "bill" : "bills"}`;
  return (
    <section aria-labelledby={headingId} className="discover__results" data-results={scope}>
      <div className="discover__results-head">
        <H id={headingId} className="type-section">
          {found && !found.personal && area ? `Bills on ${area.title.toLowerCase()}` : (count ?? "Your bills")}
        </H>
        <p className="text-ink-muted">
          {found && !found.personal ? (
            <KeepTogether text={`${count}. Choose what applies to narrow these.`} />
          ) : sources.length > 0 ? (
            <KeepTogether text={`For: ${sources.join(" · ")}`} />
          ) : null}
        </p>
      </div>
      {body}
    </section>
  );
}

/** One bill: what it would do, why it is here, and where it stands. The whole preview opens the bill's page. */
function Preview({
  match,
  personal,
  heading: H,
  onOpen,
}: {
  match: EditionMatch;
  personal: boolean;
  heading: "h4" | "h5";
  onOpen: (bill: string) => void;
}) {
  const { bill } = match;
  const key = keyOf(match);
  const e = match.evidence[0];
  const r = reasonText(e);
  const reason = firstSentence(r.text);
  const standing = STANDING_LABELS[legalStanding(bill.status, bill.bill_type)];
  return (
    <li className="preview" data-bill={key}>
      <H className="type-headline">
        <Link href={billHref(bill)} className="preview__link entry-link" onClick={() => onOpen(key)}>
          <KeepTogether text={bill.analysis.headline} />
        </Link>
      </H>
      <p className="preview__why">
        <span className="preview__for">
          {personal ? "As" : "For"} someone who {e.choice.phrase}:
        </span>{" "}
        <KeepTogether text={r.source === "named" ? `${r.label}: ${reason}` : reason} />
        {r.condition && <span className="text-ink-muted"> Only in some cases.</span>}
      </p>
      <p className="preview__status text-ink-muted">
        <span className="text-ink">{bill.identifier}</span> · {standing}
      </p>
    </li>
  );
}
