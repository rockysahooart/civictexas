"use client";
// The calendar: the next date first, then a month at a glance beside a chronological agenda, both filtered by the same
// key of event types and both opening the same details for an event. Each type is marked by a small coloured dot beside
// a one-line title, in ink, and its name is always printed or read with it; confirmed, tentative, conditional, cancelled
// and rescheduled are said in words. Pointing at an event, or moving focus to it, shows its full title and labels.
// "For you" uses what the visitor chose on the front page, matched in this browser against the same published data
// (lib/calendar-personal.ts); nothing is sent. Dates that apply to everyone stay when the calendar is narrowed.
import Link from "next/link";
import { SheetDisclosure } from "@/components/sheet";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import {
  EVENT_TYPES,
  STATUS_LABELS,
  TIERS,
  certaintyLabel,
  monthName,
  monthOf,
  monthWeeks,
  shortTitle,
  tierLabel,
  tierOf,
  typeOf,
  type CalendarEvent,
  type EventKind,
} from "@/lib/calendar";
import { appliesToEveryone, forYou, type ForYou } from "@/lib/calendar-personal";
import { useEditionPrefs } from "@/lib/edition-preferences";
import { matchChoices } from "@/lib/impact/edition";
import { useEdition } from "@/lib/impact/use-edition";
import { keepLastWordsTogether } from "@/lib/typography";

export type AgendaView = "upcoming" | "past";
type MonthNav = { month: string; prev: string; next: string };

const day = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { ...opts, timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
const longDay = (iso: string) => day(iso, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** Months of the agenda shown on phones and tablets before "Show n later dates". */
const FIRST_MONTHS = 3;
/** Bills listed under an event before "Show all". */
const SHOWN = 8;
/** Events in a day of the month before "+N more" (that button takes the last of these lines). */
const PER_DAY = 3;

export function CalendarView({
  events,
  today,
  view,
  month,
  legend,
  sources,
}: {
  /** Everything from today on, the month shown, and (for the past view) what came before. */
  events: CalendarEvent[];
  today: string;
  view: AgendaView;
  month: MonthNav;
  legend: React.ReactNode;
  sources: React.ReactNode;
}) {
  /* ---- What the visitor chose, and what it finds -------------------------------------------------------------- */
  const { prefs, hydrated } = useEditionPrefs();
  const choices = useMemo(() => (hydrated ? prefs.choices : []), [hydrated, prefs.choices]);
  const { state } = useEdition(choices.length > 0);
  const billKeys = useMemo(
    () => (choices.length > 0 && state.status === "ready" ? new Set(matchChoices(state.data.bills, choices).map((m) => `${m.bill.session_id}-${m.bill.identifier}`)) : null),
    [choices, state],
  );
  const personal = useMemo(() => {
    const out = new Map<string, ForYou>();
    if (choices.length === 0) return out;
    for (const e of events) {
      const f = forYou(e, choices, billKeys);
      if (f) out.set(e.id, f);
    }
    return out;
  }, [events, choices, billKeys]);

  /* ---- Filters: event types, and only what's relevant to you -------------------------------------------------- */
  const [hidden, setHidden] = useState<ReadonlySet<EventKind>>(new Set());
  const [mine, setMine] = useState(false);
  // Phones and tablets: the agenda's first three months, then "Show n later dates" (all of them from 1024px).
  const [allMonths, setAllMonths] = useState(false);
  const laterRef = useRef<HTMLHeadingElement>(null);
  const narrowing = mine && choices.length > 0;
  const visible = useCallback(
    (e: CalendarEvent) => !hidden.has(e.kind) && (!narrowing || appliesToEveryone(e) || personal.has(e.id)),
    [hidden, narrowing, personal],
  );
  const toggleType = (k: EventKind) =>
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  const upcoming = useMemo(() => events.filter((e) => e.date >= today), [events, today]);
  const shown = useMemo(() => events.filter(visible), [events, visible]);
  const agenda = useMemo(
    () => (view === "past" ? shown.filter((e) => e.date < today).reverse() : shown.filter((e) => e.date >= today)),
    [shown, view, today],
  );
  const next = useMemo(() => shown.filter((e) => e.date >= today && e.status !== "cancelled"), [shown, today]);
  const counts = useMemo(() => {
    const c = new Map<EventKind, number>();
    for (const e of upcoming) if (!narrowing || appliesToEveryone(e) || personal.has(e.id)) c.set(e.kind, (c.get(e.kind) ?? 0) + 1);
    return c;
  }, [upcoming, narrowing, personal]);

  /* ---- Details: one dialog for the grid and the agenda. Its address is the event's (#id), so a date can be linked
     to and the back button isn't needed to close it; the hash is the state. */
  const hash = useSyncExternalStore(subscribeHash, readHash, () => "");
  const open = events.find((e) => e.id === hash) ?? null;
  const dialog = useRef<HTMLDialogElement>(null);
  /* A close event is queued and arrives after the dialog is hidden, by when the address may already name a date again.
     So the address is cleared as a close begins (Escape's cancel, the Close form's submit), each close begun here is
     marked, and the close event clears the address only for a close nothing here saw begin. */
  const closing = useRef(false);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) {
      closing.current = true;
      d.close();
    }
  }, [open]);
  const show = (id: string) => setHash(id);
  const dismiss = () => {
    closing.current = true;
    if (readHash()) setHash(null);
  };
  const closed = () => {
    if (closing.current) closing.current = false;
    else if (readHash()) setHash(null);
  };

  /* Pointing at an event, or focusing it, previews it in full. Escape hides the preview until the pointer moves. */
  const [peekOff, setPeekOff] = useState(false);
  useEffect(() => {
    const key = (ev: KeyboardEvent) => ev.key === "Escape" && setPeekOff(true);
    const move = () => setPeekOff(false);
    window.addEventListener("keydown", key);
    window.addEventListener("pointermove", move);
    window.addEventListener("focusin", move);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("focusin", move);
    };
  }, []);

  const total = agenda.length;
  return (
    <div className="calx" data-view={view} data-peek={peekOff ? "off" : undefined}>
      <section className="calx__next" aria-labelledby="cal-next">
        <h2 id="cal-next" className="type-label text-ink-muted">
          {narrowing ? "Next for you" : "Next on the calendar"}
        </h2>
        {next.length === 0 ? (
          <p className="calx__none">
            {keepLastWordsTogether(
              hidden.size > 0 || narrowing ? "Nothing ahead matches these filters." : "Nothing ahead is on the record yet. Dates appear here as soon as they are posted.",
            )}
          </p>
        ) : (
          <NextEvent event={next[0]} after={next.slice(1, 4)} today={today} personal={personal} onOpen={show} />
        )}
      </section>

      {/* Phones and tablets: one row saying what is shown, opening the filters in a bottom sheet; from 1024px, in the
          sidebar as before (components/sheet.tsx). */}
      <SheetDisclosure
        wide="plain"
        title="What the calendar shows"
        className="calx__filters-host"
        triggerClassName="cal-filter-row"
        bodyClassName="calx__filters"
        testId="calendar-filters"
        trigger={
          <>
            <span>
              <span className="font-medium">Show</span>{" "}
              <span className="text-ink-muted">
                {hidden.size === 0 ? "every type" : `${EVENT_TYPES.length - hidden.size} of ${EVENT_TYPES.length} types`}
                {mine ? ", only what’s relevant to you" : ""}
              </span>
            </span>
            <span className="link" aria-hidden="true">Change</span>
          </>
        }
      >
        <fieldset className="cal-key">
          <legend className="type-subsection font-medium">Show</legend>
          <ul>
            {EVENT_TYPES.map((t) => (
              <li key={t.id}>
                <button type="button" className="cal-key__type" data-kind={t.id} aria-pressed={!hidden.has(t.id)} onClick={() => toggleType(t.id)}>
                  <Dot />
                  <span className="cal-key__label">{t.label}</span>
                  <span className="meta text-ink-muted tabular-nums">
                    {counts.get(t.id) ?? 0}
                    <span className="sr-only"> upcoming</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {hidden.size > 0 && (
            <button type="button" className="link cal-key__all" onClick={() => setHidden(new Set())}>
              Show every type
            </button>
          )}
        </fieldset>
        <div className="cal-mine">
          <label className="flex min-h-6 cursor-pointer items-start gap-2">
            <input
              type="checkbox"
              checked={mine}
              onChange={(e) => setMine(e.target.checked)}
              disabled={hydrated && choices.length === 0}
              className="mt-1 size-4 accent-[var(--select)]"
            />
            <span>Only what’s relevant to you</span>
          </label>
          <p className="meta text-ink-muted">
            {choices.length > 0 ? (
              keepLastWordsTogether(
                "Dates marked For you have a bill relevant to what you chose on For you, or an agenda that mentions it. Session dates and deadlines apply to everyone and stay.",
              )
            ) : (
              <>
                {keepLastWordsTogether("Choose what applies to you on For you, and dates relevant to you are marked here.")}{" "}
                <Link href="/#your-edition" className="link">
                  Choose on For you
                </Link>
              </>
            )}
          </p>
          {choices.length > 0 && state.status === "error" && (
            <p className="meta">{keepLastWordsTogether("We couldn’t load the bills to match, so only agendas are checked.")}</p>
          )}
        </div>
        <p role="status" className="sr-only">
          {`${plural(total, "date", "dates")} ${view === "past" ? "before today" : "from today"}`}
          {narrowing ? ", relevant to you" : ""}
        </p>
      </SheetDisclosure>

      <section className="calx__month" aria-labelledby="cal-month">
        <MonthGrid month={month} events={shown.filter((e) => monthOf(e.date) === month.month)} today={today} personal={personal} onOpen={show} next={next[0]} />
      </section>

      <section className="calx__agenda" aria-labelledby="cal-agenda">
        <div className="calx__agenda-head">
          <h2 id="cal-agenda" className="type-section">
            {view === "past" ? "Earlier" : "Coming up"}
          </h2>
          <nav aria-label="Agenda" className="cal-views">
            <ul>
              <li>
                <Link href={`/calendar?month=${month.month}`} className="link" aria-current={view === "upcoming" ? "page" : undefined}>
                  Coming up
                </Link>
              </li>
              <li>
                <Link href={`/calendar?view=past&month=${month.month}`} className="link" aria-current={view === "past" ? "page" : undefined}>
                  Earlier
                </Link>
              </li>
            </ul>
          </nav>
        </div>
        {agenda.length === 0 ? (
          <p>{view === "past" ? "No earlier dates match these filters." : "No dates ahead match these filters."}</p>
        ) : (
          (() => {
            const groups = groupByMonth(agenda);
            const later = groups.slice(FIRST_MONTHS).reduce((n, g) => n + g.events.length, 0);
            return (
              <div className="cal-agenda-months" data-all={allMonths || later === 0 ? "" : undefined}>
                {groups.map((g, i) => (
            <div key={g.month} className={i >= FIRST_MONTHS ? "cal-agenda-month cal-agenda-month--later" : "cal-agenda-month"}>
              <h3
                ref={i === FIRST_MONTHS ? laterRef : undefined}
                tabIndex={i === FIRST_MONTHS ? -1 : undefined}
                className="cal-agenda-month__name type-subsection"
              >
                {monthName(g.month)}
              </h3>
              <ol className="cal-agenda">
                {g.events.map((e) => (
                  <li key={e.id}>
                    <AgendaItem event={e} today={today} forYou={personal.get(e.id)} onOpen={show} />
                  </li>
                ))}
              </ol>
            </div>
                ))}
                {later > 0 && !allMonths && (
                  <p className="cal-agenda-more">
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() => {
                        flushSync(() => setAllMonths(true));
                        laterRef.current?.focus();
                      }}
                    >
                      Show {plural(later, "later date", "later dates")}
                    </button>
                  </p>
                )}
              </div>
            );
          })()
        )}
      </section>

      <div className="calx__key">
        {legend}
        {sources}
      </div>

      <dialog ref={dialog} className="cal-dialog" aria-labelledby="cal-dialog-title" onCancel={dismiss} onSubmit={dismiss} onClose={closed}>
        {open && <EventDetails event={open} today={today} forYou={personal.get(open.id)} />}
      </dialog>
    </div>
  );
}

const HASH_EVENT = "calendar-hash";
function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener(HASH_EVENT, onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener(HASH_EVENT, onChange);
  };
}
const readHash = () => decodeURIComponent(window.location.hash.slice(1));
function setHash(id: string | null) {
  const url = window.location.pathname + window.location.search + (id ? `#${encodeURIComponent(id)}` : "");
  window.history.replaceState(window.history.state, "", url);
  window.dispatchEvent(new Event(HASH_EVENT));
}

function groupByMonth(events: CalendarEvent[]) {
  const out: { month: string; events: CalendarEvent[] }[] = [];
  for (const e of events) {
    const m = monthOf(e.date);
    if (out.at(-1)?.month === m) out.at(-1)!.events.push(e);
    else out.push({ month: m, events: [e] });
  }
  return out;
}

/* ---- Pieces --------------------------------------------------------------------------------------------------- */

/** The event type's colour: a small dot, never the only cue (the type's name is printed or read beside it). */
function Dot() {
  return <span className="cal-dot" aria-hidden="true" />;
}

/** A status or condition in a word or two, for the one line under a title: "Cancelled", "Conditional", "For you". */
function flags(e: CalendarEvent) {
  const tier = tierOf(e.certainty);
  return [
    e.status && STATUS_LABELS[e.status],
    tier !== "confirmed" && (e.certainty === "expected" ? "Expected" : tierLabel(tier)),
  ].filter(Boolean) as string[];
}

/** Type, then any status or condition, in words: "Committee · Cancelled", "Deadline · Tentative". */
function Labels({ event: e, forYou: f, dot = false }: { event: CalendarEvent; forYou?: ForYou; dot?: boolean }) {
  const tier = tierOf(e.certainty);
  return (
    <span className="cal-labels">
      {dot && <Dot />}
      <span className="cal-type">{typeOf(e.kind).short}</span>
      {e.status && <span className="cal-status">{STATUS_LABELS[e.status]}</span>}
      {tier !== "confirmed" && <span className="cal-status">{e.certainty === "expected" ? "Expected" : tierLabel(tier)}</span>}
      {f && <span className="cal-foryou">For you</span>}
    </span>
  );
}

const when = (e: CalendarEvent) => [e.time && `${e.time}${e.timeNote ? ` ${e.timeNote}` : ""}`, e.location].filter(Boolean).join(" · ");

/** The full event, shown while it is pointed at or focused. Hidden from assistive technology: the button's own text
 *  already holds the whole title and labels, and selecting it opens the details. */
function Peek({ event: e, forYou: f, today }: { event: CalendarEvent; forYou?: ForYou; today: string }) {
  return (
    <span className="cal-peek" aria-hidden="true">
      <span className="cal-peek__date">
        {longDay(e.date)}
        {e.date === today && " · Today"}
      </span>
      <Labels event={e} forYou={f} dot />
      <span className="cal-peek__title">{keepLastWordsTogether(e.title)}</span>
      {when(e) && <span className="cal-peek__when">{when(e)}</span>}
    </span>
  );
}

function NextEvent({
  event: e,
  after,
  today,
  personal,
  onOpen,
}: {
  event: CalendarEvent;
  after: CalendarEvent[];
  today: string;
  personal: Map<string, ForYou>;
  onOpen: (id: string) => void;
}) {
  const take = e.participation?.find((p) => p.url);
  return (
    <div className="cal-next" data-kind={e.kind} data-tier={tierOf(e.certainty)} data-status={e.status}>
      <div className="cal-next__lead" data-kind={e.kind} data-tier={tierOf(e.certainty)} data-status={e.status}>
        <p className="cal-next__date">
          <time dateTime={e.date}>{longDay(e.date)}</time>
          {e.date === today && <span> · Today</span>}
        </p>
        <Labels event={e} forYou={personal.get(e.id)} dot />
        <h3 className="type-section cal-next__title font-normal">{keepLastWordsTogether(e.title)}</h3>
        {when(e) && <p className="meta">{when(e)}</p>}
        {e.statusNote && e.status !== "revised" && <p className="meta">{e.statusNote}</p>}
        <p className="cal-next__actions">
          <button type="button" className="link" onClick={() => onOpen(e.id)}>
            Details, agenda and sources<span className="sr-only"> for {e.title}</span>
          </button>
          {take && (
            <a href={take.url} className="link" rel="external">
              {take.label ?? "How to take part"}
            </a>
          )}
        </p>
      </div>
      {after.length > 0 && (
        <div className="cal-next__after">
          <h3 className="type-label font-normal text-ink-muted">After that</h3>
          <ol>
            {after.map((a) => (
              <li key={a.id}>
                <AgendaItem event={a} today={today} forYou={personal.get(a.id)} onOpen={onOpen} />
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function AgendaItem({ event: e, today, forYou: f, onOpen }: { event: CalendarEvent; today: string; forYou?: ForYou; onOpen: (id: string) => void }) {
  return (
    <button
      type="button"
      className="cal-item"
      data-kind={e.kind}
      data-tier={tierOf(e.certainty)}
      data-status={e.status}
      onClick={() => onOpen(e.id)}
      aria-haspopup="dialog"
    >
      <span className="cal-item__date meta tabular-nums">
        <time dateTime={e.date}>{day(e.date, { weekday: "short", month: "short", day: "numeric" })}</time>
        {e.date === today && " · Today"}
        {e.time && ` · ${e.time}`}
      </span>
      <span className="cal-item__line">
        <Dot />
        <span className="cal-item__title">{e.title}</span>
      </span>
      <Labels event={e} forYou={f} />
      <Peek event={e} forYou={f} today={today} />
    </button>
  );
}

const WEEKDAYS = [
  ["Sun", "Sunday"],
  ["Mon", "Monday"],
  ["Tue", "Tuesday"],
  ["Wed", "Wednesday"],
  ["Thu", "Thursday"],
  ["Fri", "Friday"],
  ["Sat", "Saturday"],
];

/** A month at a glance, from tablets up; phones read the agenda. Each event opens its details. */
function MonthGrid({
  month,
  events,
  today,
  personal,
  onOpen,
  next,
}: {
  month: MonthNav;
  events: CalendarEvent[];
  today: string;
  personal: Map<string, ForYou>;
  onOpen: (id: string) => void;
  next?: CalendarEvent;
}) {
  const on = new Map<string, CalendarEvent[]>();
  for (const e of events) on.set(e.date, [...(on.get(e.date) ?? []), e]);
  const name = monthName(month.month);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const expand = (d: string) => setOpen((o) => new Set(o).add(d));
  return (
    <div className="cal-grid">
      <div className="cal-grid__head">
        <h2 id="cal-month" className="type-section">
          {name}
        </h2>
        <nav aria-label="Months" className="cal-grid__nav">
          <Link href={`/calendar?month=${month.prev}`} className="link">
            <span aria-hidden="true">←</span>
            {monthName(month.prev)}
          </Link>
          {month.month !== monthOf(today) && (
            <Link href="/calendar" className="link">
              This month
            </Link>
          )}
          <Link href={`/calendar?month=${month.next}`} className="link">
            {monthName(month.next)}
            <span aria-hidden="true">→</span>
          </Link>
        </nav>
      </div>
      {events.length === 0 && (
        <p className="cal-grid__empty">
          {keepLastWordsTogether(`Nothing on the record in ${name} for the types shown.`)}{" "}
          {next && monthOf(next.date) !== month.month && (
            <Link href={`/calendar?month=${monthOf(next.date)}#${encodeURIComponent(next.id)}`} className="link">
              Next: {day(next.date, { month: "long", day: "numeric" })}, {next.title}
            </Link>
          )}
        </p>
      )}
      <table className="cal-table">
        <caption className="sr-only">{name}: each day and what happens on it</caption>
        <thead>
          <tr>
            {WEEKDAYS.map(([short, long]) => (
              <th key={short} scope="col" className="meta">
                <abbr title={long}>{short}</abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthWeeks(month.month).map((week, i) => (
            <tr key={i}>
              {week.map((d, j) =>
                d ? (
                  <td key={d} aria-current={d === today ? "date" : undefined} data-past={d < today ? "" : undefined}>
                    <span className="cal-table__day tabular-nums">
                      {Number(d.slice(8))}
                      <span className="sr-only"> {day(d, { weekday: "long", month: "long" })}</span>
                      {d === today && <span className="cal-table__today"> Today</span>}
                    </span>
                    {(() => {
                      const all = on.get(d) ?? [];
                      const shown = open.has(d) || all.length <= PER_DAY ? all : all.slice(0, PER_DAY - 1);
                      const more = all.length - shown.length;
                      return (
                        <>
                          {shown.map((e) => {
                            const f = personal.get(e.id);
                            const flag = flags(e).join(" · ");
                            return (
                              <button
                                key={e.id}
                                type="button"
                                className="cal-chip"
                                data-kind={e.kind}
                                data-tier={tierOf(e.certainty)}
                                data-status={e.status}
                                onClick={() => onOpen(e.id)}
                                aria-haspopup="dialog"
                              >
                                <span className="cal-chip__line">
                                  <Dot />
                                  <span className="cal-chip__title">{shortTitle(e)}</span>
                                </span>
                                <span className="sr-only">, {typeOf(e.kind).short}</span>
                                {(flag || f) && (
                                  <span className="cal-chip__flag">
                                    {flag}
                                    {f && (
                                      <>
                                        {flag && " · "}
                                        <span className="cal-foryou">For you</span>
                                      </>
                                    )}
                                  </span>
                                )}
                                <Peek event={e} forYou={f} today={today} />
                              </button>
                            );
                          })}
                          {more > 0 && (
                            <button
                              type="button"
                              className="cal-more"
                              onClick={(ev) => {
                                // The button goes once the day is open; focus moves to the first event it showed.
                                const cell = ev.currentTarget.closest("td");
                                expand(d);
                                requestAnimationFrame(() => cell?.querySelectorAll<HTMLButtonElement>(".cal-chip")[PER_DAY - 1]?.focus());
                              }}
                            >
                              +{more} more<span className="sr-only"> on {day(d, { month: "long", day: "numeric" })}</span>
                            </button>
                          )}
                        </>
                      );
                    })()}
                  </td>
                ) : (
                  <td key={`empty-${j}`} />
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EventDetails({ event: e, today, forYou: f }: { event: CalendarEvent; today: string; forYou?: ForYou }) {
  const tier = tierOf(e.certainty);
  const tierText = TIERS.find((t) => t.id === tier)!.text;
  const [allBills, setAllBills] = useState(false);
  const bills = allBills ? e.bills : e.bills.slice(0, SHOWN);
  const total = e.billsTotal ?? e.bills.length;
  return (
    <div className="cal-dialog__body" data-kind={e.kind} data-status={e.status}>
      <div className="cal-dialog__top">
        <Labels event={e} forYou={f} dot />
        <form method="dialog">
          <button type="submit" className="cal-dialog__close link">
            Close
          </button>
        </form>
      </div>
      <h2 id="cal-dialog-title" className="type-section">
        {keepLastWordsTogether(e.title)}
      </h2>
      <dl className="cal-facts">
        <div>
          <dt>When</dt>
          <dd>
            <time dateTime={e.date}>{longDay(e.date)}</time>
            {e.time && `, ${e.time}`}
            {e.timeNote && ` ${e.timeNote}`}
            {e.date === today && " (today)"}
          </dd>
        </div>
        {e.location && (
          <div>
            <dt>Where</dt>
            <dd>{e.location}</dd>
          </div>
        )}
        {e.chair && (
          <div>
            <dt>Chair</dt>
            <dd>{e.chair}</dd>
          </div>
        )}
        <div>
          <dt>How certain</dt>
          <dd>
            {e.status === "cancelled" ? "Cancelled. " : e.status === "rescheduled" ? "Rescheduled. " : ""}
            {tierLabel(tier)}
            {certaintyLabel(e.certainty).toLowerCase() !== tierLabel(tier).toLowerCase() && ` (${certaintyLabel(e.certainty).toLowerCase()})`}:{" "}
            {keepLastWordsTogether(tierText)}
          </dd>
        </div>
      </dl>
      {e.statusNote && e.status !== "revised" && <p className="cal-dialog__note">{keepLastWordsTogether(e.statusNote)}</p>}
      {e.status === "revised" && <p className="meta text-ink-muted">{keepLastWordsTogether("The committee revised this notice after first posting it. This is the latest version.")}</p>}
      {e.text && <p className="measure">{keepLastWordsTogether(e.text)}</p>}

      {f && (
        <section aria-labelledby="cal-dialog-foryou" className="cal-dialog__section">
          <h3 id="cal-dialog-foryou" className="type-label font-normal">
            Why it’s marked For you
          </h3>
          <ul>
            {f.bills.length > 0 && <li>{keepLastWordsTogether(`${f.bills.join(", ")} ${f.bills.length === 1 ? "is" : "are"} relevant to what you chose on For you.`)}</li>}
            {f.mentions.map((m) => (
              <li key={m.phrase}>
                For someone who {m.phrase}: the agenda mentions “{m.word}”.
              </li>
            ))}
          </ul>
        </section>
      )}

      {e.agenda && e.agenda.length > 0 && (
        <section aria-labelledby="cal-dialog-agenda" className="cal-dialog__section">
          <h3 id="cal-dialog-agenda" className="type-label font-normal">
            Agenda, from the notice
          </h3>
          <div className="cal-dialog__agenda measure">
            {e.agenda.map((a, i) => (
              <p key={i}>{keepLastWordsTogether(a)}</p>
            ))}
          </div>
        </section>
      )}

      {total > 0 && (
        <section aria-labelledby="cal-dialog-bills" className="cal-dialog__section">
          <h3 id="cal-dialog-bills" className="type-label font-normal">
            {plural(total, "bill", "bills")}
          </h3>
          <ul className="cal-bills">
            {bills.map((b) => (
              <li key={b.key}>
                <Link href={b.href} className="toc-link font-medium whitespace-nowrap" rel={b.external ? "external" : undefined}>
                  {b.identifier}
                </Link>
                {b.external && <span className="meta text-ink-muted"> (official record)</span>}{" "}
                {b.caption && <span className="type-official">{b.caption}</span>}
              </li>
            ))}
          </ul>
          {e.bills.length > SHOWN && !allBills && (
            <button type="button" className="link" onClick={() => setAllBills(true)}>
              Show all {e.bills.length.toLocaleString("en-US")}
            </button>
          )}
          {e.billsTotal && (allBills || e.bills.length <= SHOWN) && e.sourceUrl && (
            <p className="meta">
              <a href={e.sourceUrl} className="link" rel="external">
                {`All ${e.billsTotal.toLocaleString("en-US")} on the official report`}
              </a>
            </p>
          )}
        </section>
      )}

      {e.participation && e.participation.length > 0 && (
        <section aria-labelledby="cal-dialog-take-part" className="cal-dialog__section">
          <h3 id="cal-dialog-take-part" className="type-label font-normal">
            How to take part
          </h3>
          <ul className="cal-take-part measure">
            {e.participation.map((p, i) => (
              <li key={i}>
                {p.text && <span>{keepLastWordsTogether(p.text)}{p.url ? ": " : ""}</span>}
                {p.url && (
                  <a href={p.url} className="link" rel="external">
                    {p.label ?? p.url}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="cal-dialog-sources" className="cal-dialog__section">
        <h3 id="cal-dialog-sources" className="type-label font-normal">
          Sources
        </h3>
        <ul className="meta">
          {e.sourceUrl ? (
            <li>
              <a href={e.sourceUrl} className="link" rel="external">
                {e.source}
              </a>
            </li>
          ) : (
            <li>{e.source}</li>
          )}
          {(e.documents ?? [])
            .filter((d) => d.url !== e.sourceUrl)
            .map((d) => (
              <li key={d.url}>
                <a href={d.url} className="link" rel="external">
                  {d.label}
                </a>
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}
