"use client";
// For you, as one component: stages 2 and 3 of the front page (front-stage.tsx). Open a category, tick what applies,
// and "View 12 relevant bills" appears under the categories (held at the bottom of the screen on phones and tablets);
// it closes every category and puts the bills in their place as the page's main content (beside the categories from
// desktop up). No scroll or jump to a section further down.
//
//   - Five categories (lib/impact/areas.ts), all closed on arrival. Each opens and closes only when the reader says so:
//     opening one never closes another (the owner's choice, Dec 9, 2026). Choices persist when a category closes. A
//     category holding choices says so on its closed header: its title in medium weight and a filled "2 chosen".
//   - Stage 2 shows no bills and no empty results. As soon as something is chosen, the action says how many distinct
//     bills everything chosen finds, and updates as the choices change; when they find none, it is not offered, and a
//     line says so plainly instead (the owner's choice, Dec 9, 2026). The action is the only way to stage 3: the bills
//     of everything chosen, in every category together, with the heading naming those circumstances and taking focus.
//     Reopening a category returns to stage 2 to refine; clearing every choice does too.
//   - A circumstance shows as chosen by its ticked box, a light-blue fill and a medium-weight label, never by colour
//     alone. A field's jobs and the regions appear under their circumstance once it is ticked: a refinement, not a
//     second accordion. An open category's header stays under the masthead while its circumstances scroll, so closing
//     it never needs a scroll back.
//   - Identity & community names characteristics (race and ethnicity, sex, gender identity, religion or belief), never
//     asks which is the reader's, and offers "Prefer not to say", which chooses nothing and clears that category. Its
//     choices are kept on the device only with their own "Remember these too" (edition-preferences.ts).
//   - Four bills first; "Show more" adds six in place and moves focus to the first new one.
//   - Choices are kept in this browser only (edition-preferences.ts) and matched here; nothing about them is sent.
//     The view (which categories are open, whether the bills were shown, how many, where the reader was) is kept in
//     this module's memory for the tab, never in storage; the address carries only the stage (#your-edition). So
//     Back from a bill returns to the same place.
import Link from "next/link";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { KeepTogether } from "@/components/keep-together";
import { STANDING_LABELS, legalStanding } from "@/lib/help/status-guidance";
import { AREAS, isOn, shownCount, toggleShown, type AreaOption } from "@/lib/impact/areas";
import { reasonLead, reasonText } from "@/lib/impact/choices";
import { matchChoices, type EditionMatch } from "@/lib/impact/edition";
import { useEdition } from "@/lib/impact/use-edition";
import { isIdentity, useEditionPrefs } from "@/lib/edition-preferences";
import { keepLastWordsTogether } from "@/lib/typography";
import { changeStage, setBillsShown, useStage } from "./front-stage";
import { Coverage } from "./personal-edition";
import { billHref } from "./story";

/** Bills shown at first, and how many more each "Show more" adds: even, so the two columns from desktop up fill. */
const FIRST = 4;
const MORE = 6;
/** The one list: what every choice finds together. */
const ALL = "all";
/** What the choices found when they find nothing analyzed. */
const NONE = "No analyzed bills match what you chose yet.";

/* ---- The view, kept for the tab --------------------------------------------------------------------------------- */

type Back = { y: number; bill: string };
const view: { open: string[]; shown: Record<string, number>; back: Back | null; revealed: boolean; declined: boolean } = {
  // Every category is closed on arrival; the reader's own opening and closing is kept for the tab.
  open: [],
  shown: {},
  back: null,
  // Whether the bills have been shown (stage 3) since something was last chosen.
  revealed: false,
  // "Prefer not to say" in Identity & community: a state of the page, never stored.
  declined: false,
};
/** Keep part of the view for the tab. */
const keep = (patch: Partial<typeof view>) => Object.assign(view, patch);

// Whether this page was reached with Back or Forward: only then is the reader's place restored.
let poppedAt = 0;
if (typeof window !== "undefined") window.addEventListener("popstate", () => (poppedAt = Date.now()));

/** The id of the discovery section's heading, where the introduction's button moves focus. */
export const DISCOVER_HEADING = "your-edition-heading";

const keyOf = (m: EditionMatch) => `${m.bill.session_id}-${m.bill.identifier}`;

/** The reviewed reason's first sentence: one short line of why, in the summary's own words. */
function firstSentence(text: string): string {
  const [first] = text.split(/(?<=[.;])\s+(?=[A-Z])/);
  return first.length >= 24 ? first.replace(/;$/, ".") : text;
}

/* ---- The component ---------------------------------------------------------------------------------------------- */

export function Discovery({ held, analyzed }: { held: number; analyzed: number }) {
  const { prefs, hydrated, toggle, setChoices, setRemember, setRememberIdentity, reset } = useEditionPrefs();
  const [declined, setDeclinedState] = useState(view.declined);
  const setDeclined = (on: boolean) => {
    keep({ declined: on });
    setDeclinedState(on);
  };
  const chosen = useMemo(() => (hydrated ? prefs.choices : []), [hydrated, prefs.choices]);
  const set = useMemo(() => new Set(chosen), [chosen]);
  const { state, retry } = useEdition();
  const data = state.status === "ready" ? state.data : null;
  const uid = useId();

  // Which categories are open: none on arrival, then only what the reader opens and closes.
  const [open, setOpenState] = useState<ReadonlySet<string>>(() => new Set(view.open));
  const setOpen = useCallback((id: string, on: boolean) => {
    setOpenState((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      keep({ open: [...next] });
      return next;
    });
  }, []);

  const [shown, setShownState] = useState<Record<string, number>>(view.shown);
  const showMore = (scope: string) => {
    const next = { ...shown, [scope]: (shown[scope] ?? FIRST) + MORE };
    keep({ shown: next });
    setShownState(next);
  };

  // Stage 3: entered only by the action, left by "Change what you chose" or by clearing every choice.
  const [revealed, setRevealed] = useState(view.revealed);
  if (hydrated && revealed && chosen.length === 0) setRevealed(false);
  useEffect(() => {
    keep({ revealed });
  }, [revealed]);
  const billsShown = revealed && chosen.length > 0 && open.size === 0;
  useLayoutEffect(() => setBillsShown(billsShown), [billsShown]);
  useEffect(() => () => setBillsShown(false), []);

  /** Open or close a category; opening one from stage 3 returns to stage 2. */
  const toggleArea = (id: string, on: boolean) => {
    if (!(on && billsShown)) return setOpen(id, on);
    changeStage(() => {
      setRevealed(false);
      setOpen(id, true);
    });
  };

  /** Back from the bills to the categories (stage 2), all closed, the counted action ready again. */
  const changeChoices = () =>
    changeStage(
      () => setRevealed(false),
      () => {
        window.scrollTo({ top: 0, behavior: "instant" });
        document.getElementById(DISCOVER_HEADING)?.focus({ preventScroll: true });
      },
    );

  /** The action: every category closed, and the bills in their place, their heading focused at the top. */
  const viewBills = () =>
    changeStage(
      () => {
        keep({ open: [] });
        setOpenState(new Set());
        setRevealed(true);
        setChanged(true);
      },
      () => {
        window.scrollTo({ top: 0, behavior: "instant" });
        document.getElementById(`results-${ALL}`)?.focus({ preventScroll: true });
      },
    );

  // What everything chosen finds; nothing chosen, nothing found.
  const found = useMemo(() => (data && chosen.length > 0 ? matchChoices(data.bills, chosen) : null), [data, chosen]);

  // Announce what the choices find when the reader changes them, never on arrival; and when the last choice goes.
  const [changed, setChanged] = useState(false);
  const n = found?.length ?? 0;
  const bills = `${n.toLocaleString("en-US")} ${n === 1 ? "bill" : "bills"}`;
  const announcement = (() => {
    if (!changed || !data) return "";
    if (!found) return "Nothing chosen. No bills shown.";
    if (n === 0) return NONE;
    return billsShown ? `${bills} for what you chose.` : `${bills} match what you chose.`;
  })();
  const onSet = (ids: string[]) => {
    setChanged(true);
    if (ids.some(isIdentity)) setDeclined(false);
    setChoices(ids);
  };
  /** "Prefer not to say": clears the identity choices and chooses nothing in their place. */
  const decline = (on: boolean) => {
    setDeclined(on);
    if (on && chosen.some(isIdentity)) onSet(chosen.filter((id) => !isIdentity(id)));
  };
  const onToggle = (id: string) => {
    setChanged(true);
    toggle(id);
  };

  // Back from a bill: the same stage, the same bills shown, the same place on the page, and focus on the bill. Once
  // the choices are on the page again (not under the introduction), so the bill can take focus; and a frame later,
  // after the router has brought the address's #your-edition into view, so the reader's place wins.
  const stage = useStage();
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || !data || !hydrated || stage === "intro") return;
    restored.current = true;
    const back = view.back;
    keep({ back: null });
    if (!back || Date.now() - poppedAt > 3000) return;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        window.scrollTo({ top: back.y, behavior: "instant" });
        const link = document.querySelector<HTMLElement>(`[data-bill="${CSS.escape(back.bill)}"] .preview__link`);
        link?.focus({ preventScroll: true });
      }),
    );
  }, [data, hydrated, stage]);
  const remember = (bill: string) => keep({ back: { y: window.scrollY, bill } });


  return (
    <section
      aria-labelledby={DISCOVER_HEADING}
      id="your-edition"
      className="discover"
      data-state={hydrated ? state.status : "loading"}
      data-stage={billsShown ? "bills" : "choose"}
    >
      <div className="discover__head">
        <h2 id={DISCOVER_HEADING} tabIndex={-1} className="type-pillar">
          What applies to you?
        </h2>
        <p className="caption-aside text-ink-muted">
          {keepLastWordsTogether(billsShown ? "Open a category to change what you chose." : "Open a category and tick what applies.")}
        </p>
      </div>

      <div className="discover__body">
        {AREAS.map((area) => {
          const isOpen = open.has(area.id);
          const n = shownCount(area, set);
          const panel = `${uid}-${area.id}-panel`;
          return (
            <div key={area.id} className="discover__cat" data-open={isOpen || undefined} data-chosen={n > 0 || undefined}>
              <h3 className="discover__cat-head" style={{ viewTransitionName: `discover-${area.id}` }}>
                <button
                  type="button"
                  className="discover__toggle"
                  aria-expanded={isOpen}
                  aria-controls={panel}
                  onClick={() => toggleArea(area.id, !isOpen)}
                >
                  <span className="discover__cat-title">{area.title}</span>
                  {n > 0 && <span className="discover__count">{n} chosen</span>}
                </button>
              </h3>
              <div id={panel} className="discover__panel" hidden={!isOpen}>
                {area.id === "identity" && (
                  <p id={`${panel}-note`} className="discover__note text-ink-muted">
                    {keepLastWordsTogether(
                      "Laws that address these, for anyone. We don’t ask which is yours, and nothing here leaves this browser.",
                    )}
                  </p>
                )}
                <div
                  role="group"
                  aria-label={area.title}
                  aria-describedby={area.id === "identity" ? `${panel}-note` : undefined}
                  className="discover__options"
                >
                  <ul>
                    {area.options.map((o) => (
                      <Circumstance key={o.key} option={o} chosen={set} all={chosen} onSet={onSet} onToggle={onToggle} />
                    ))}
                    {area.id === "identity" && (
                      <li>
                        <label className="discover__option">
                          <input type="checkbox" checked={declined && n === 0} onChange={(e) => decline(e.target.checked)} />
                          <span>Prefer not to say</span>
                        </label>
                      </li>
                    )}
                  </ul>
                </div>
                {area.id === "identity" && prefs.remember && (
                  <label className="discover__remember discover__remember--identity">
                    <input
                      type="checkbox"
                      checked={prefs.rememberIdentity}
                      onChange={(e) => setRememberIdentity(e.target.checked)}
                    />
                    Remember these too
                  </label>
                )}
              </div>
            </div>
          );
        })}

        {!billsShown && chosen.length > 0 && (
          <div className="discover__next">
            {state.status === "error" && !found ? (
              <div role="alert" className="discover__none">
                <p>{keepLastWordsTogether("The bills couldn’t be loaded. Your choices are still here.")}</p>
                <button type="button" className="button button-secondary" onClick={retry}>
                  Try again
                </button>
              </div>
            ) : !found ? (
              <p role="status" className="text-ink-muted">
                Finding bills…
              </p>
            ) : n === 0 ? (
              <p className="discover__none">
                {keepLastWordsTogether(NONE)}{" "}
                <Link href="/awaiting-impact-analysis" className="link whitespace-nowrap">
                  Bills not yet analyzed
                </Link>
              </p>
            ) : (
              <button type="button" className="button discover__view" onClick={viewBills}>
                View {n.toLocaleString("en-US")} relevant {n === 1 ? "bill" : "bills"}
              </button>
            )}
          </div>
        )}

        {billsShown && (
          <Results
            scope={ALL}
            chosen={set}
            state={state.status}
            retry={retry}
            found={found}
            shown={shown[ALL] ?? FIRST}
            onMore={() => showMore(ALL)}
            onOpen={remember}
            onChange={changeChoices}
          />
        )}

        <div className="discover__foot">
          <div className="discover__controls">
            {chosen.length > 0 && (
              <button
                type="button"
                className="link discover__clear"
                onClick={() => {
                  setChanged(true);
                  setDeclined(false);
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
  chosen,
  state,
  retry,
  found,
  shown,
  onMore,
  onOpen,
  onChange,
}: {
  scope: string;
  chosen: ReadonlySet<string>;
  state: "loading" | "error" | "ready";
  retry: () => void;
  found: EditionMatch[] | null;
  shown: number;
  onMore: () => void;
  onOpen: (bill: string) => void;
  onChange: () => void;
}) {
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
  const sources = AREAS.flatMap((a) =>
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
  } else if (found.length === 0) {
    body = (
      <p className="measure">
        {keepLastWordsTogether("We haven’t analyzed a bill on this yet.")}{" "}
        <Link href="/awaiting-impact-analysis" className="link whitespace-nowrap">
          Bills not yet analyzed
        </Link>
      </p>
    );
  } else {
    const items = found.slice(0, shown);
    const left = found.length - items.length;
    body = (
      <>
        <ul ref={list} className="discover__list">
          {items.map((m) => (
            <Preview key={keyOf(m)} match={m} onOpen={onOpen} />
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

  const n = found?.length ?? null;
  const count = n === null ? null : `${n.toLocaleString("en-US")} ${n === 1 ? "bill" : "bills"}`;
  return (
    <section aria-labelledby={headingId} className="discover__results" data-results={scope}>
      <div className="discover__results-head">
        <h3 id={headingId} tabIndex={-1} className="type-section">
          {count ?? "Your bills"}
        </h3>
        <p className="text-ink-muted">{sources.length > 0 && <KeepTogether text={`For: ${sources.join(" · ")}`} />}</p>
        <p className="discover__change">
          <button type="button" className="button button-secondary" onClick={onChange}>
            Change what you chose
          </button>
        </p>
      </div>
      {body}
    </section>
  );
}

/** One bill: what it would do, why it is here, where it stands, and "View full bill". The whole preview opens the bill's
 *  page through its one link; "View full bill" says so in words and is not a second link (one tab stop per bill). */
function Preview({ match, onOpen }: { match: EditionMatch; onOpen: (bill: string) => void }) {
  const { bill } = match;
  const key = keyOf(match);
  const e = match.evidence[0];
  const r = reasonText(e);
  const reason = firstSentence(r.text);
  const standing = STANDING_LABELS[legalStanding(bill.status, bill.bill_type)];
  return (
    <li className="preview" data-bill={key}>
      <h4 className="type-headline">
        <Link href={billHref(bill)} className="preview__link entry-link" onClick={() => onOpen(key)}>
          <KeepTogether text={bill.analysis.headline} />
        </Link>
      </h4>
      <p className="preview__why">
        <span className="preview__for">
          {reasonLead(e.choice)}:
        </span>{" "}
        <KeepTogether text={r.source === "named" ? `${r.label}: ${reason}` : reason} />
        {r.condition && <span className="text-ink-muted"> Only in some cases.</span>}
      </p>
      <p className="preview__status text-ink-muted">
        <span className="text-ink">{bill.identifier}</span> · {standing}
      </p>
      <p className="preview__more" aria-hidden="true">
        View full bill <span className="preview__arrow">→</span>
      </p>
    </li>
  );
}
