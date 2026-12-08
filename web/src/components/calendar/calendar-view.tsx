"use client";
// The calendar's reading area and its sidebar (the .split grid): the views and "Only bills relevant to you" above the
// legend and sources, beside the dates (on phones the legend and sources follow the dates). Narrowing uses what the visitor chose on For you, matched in this browser
// against the same published data the front page uses; nothing is sent. Dates that apply to everyone stay.
import Link from "next/link";
import { useMemo, useState } from "react";
import { byMonth, certaintyLabel, forBills, monthName, monthWeeks, type CalendarEvent } from "@/lib/calendar";
import { useEditionPrefs } from "@/lib/edition-preferences";
import { matchChoices } from "@/lib/impact/edition";
import { useEdition } from "@/lib/impact/use-edition";
import { keepLastWordsTogether } from "@/lib/typography";

export type CalendarMode = "upcoming" | "past" | "month";
type MonthNav = { month: string; name: string; prev: { href: string; label: string }; next: { href: string; label: string } };

const day = (iso: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...opts, timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
/** Bills listed in full under a date; more go in a "Show all" disclosure. */
const SHOWN = 5;

export function CalendarView({
  events,
  mode,
  today,
  month,
  nav,
  legend,
  sources,
}: {
  events: CalendarEvent[];
  mode: CalendarMode;
  today: string;
  month?: MonthNav;
  nav: React.ReactNode;
  legend: React.ReactNode;
  sources: React.ReactNode;
}) {
  const { prefs, hydrated } = useEditionPrefs();
  const choices = useMemo(() => (hydrated ? prefs.choices : []), [hydrated, prefs.choices]);
  const [mine, setMine] = useState(false);
  const narrowing = mine && choices.length > 0;
  const { state } = useEdition(narrowing);
  const keys = useMemo(
    () => (narrowing && state.status === "ready" ? new Set(matchChoices(state.data.bills, choices).map((m) => `${m.bill.session_id}-${m.bill.identifier}`)) : null),
    [narrowing, state, choices],
  );
  const shown = keys ? forBills(events, keys) : events;
  const withBills = events.some((e) => e.bills.length > 0);

  return (
    <div className="split cal">
      <div className="split__aside cal__aside">
        {nav}
        <div className="cal-mine">
          <label className="flex min-h-6 cursor-pointer items-start gap-2">
            <input
              type="checkbox"
              checked={mine}
              onChange={(e) => setMine(e.target.checked)}
              disabled={hydrated && choices.length === 0}
              className="mt-1 size-4 accent-[var(--select)]"
            />
            <span>Only bills relevant to you</span>
          </label>
          <p className="text-ink-muted">
            {choices.length > 0 ? (
              keepLastWordsTogether("Uses what you chose on For you, in this browser. Dates that apply to everyone stay.")
            ) : (
              <>
                {keepLastWordsTogether("Choose what applies to you on For you, and this can narrow the calendar to those bills.")}{" "}
                <Link href="/#your-edition" className="link">
                  Choose on For you
                </Link>
              </>
            )}
          </p>
          <p role="status" className="sr-only">
            {narrowing ? (state.status === "ready" ? "Showing dates for bills relevant to you" : state.status === "error" ? "Couldn’t load your bills" : "Finding your bills") : ""}
          </p>
          {narrowing && state.status === "error" && <p>{keepLastWordsTogether("We couldn’t load the bills to match. Every date is shown.")}</p>}
        </div>
      </div>

      <div className="split__main cal__main">
        {month && <MonthGrid month={month} events={shown} today={today} />}
        {shown.length === 0 ? (
          <p className="pt-3">
            {mode === "month"
              ? `Nothing on the calendar in ${month?.name}.`
              : mode === "past"
                ? "No earlier dates on the calendar."
                : "Nothing upcoming on the calendar yet."}
          </p>
        ) : (
          byMonth(shown).map((g) => (
            <section key={g.month} aria-labelledby={`cal-${g.month}`} className="cal-month-list">
              <h2 id={`cal-${g.month}`} className="section-head type-section">
                {month ? `Every date in ${monthName(g.month)}` : monthName(g.month)}
              </h2>
              <ol className="cal-events">
                {g.events.map((e) => (
                  <EventItem key={e.id} event={e} today={today} />
                ))}
              </ol>
            </section>
          ))
        )}
        {keys && withBills && !shown.some((e) => e.bills.length > 0) && (
          <p className="text-ink-muted">{keepLastWordsTogether("None of these dates belong to bills relevant to your choices yet.")}</p>
        )}
      </div>

      {/* The legend and sources: beside the dates from desktops up, after them on phones. */}
      <div className="split__aside cal__aside cal__key">
        {legend}
        {sources}
      </div>
    </div>
  );
}

function EventItem({ event: e, today }: { event: CalendarEvent; today: string }) {
  const settled = e.certainty === "official" || e.certainty === "law";
  return (
    <li id={e.id} className="cal-event" data-certainty={e.certainty}>
      <p className="cal-event__when">
        <time dateTime={e.date} className="font-semibold tabular-nums">
          {day(e.date, { month: "long", day: "numeric" })}
        </time>
        <span className="meta text-ink-muted">
          {" "}
          {day(e.date, { weekday: "long" })}
          {e.date === today ? " · Today" : ""}
        </span>
      </p>
      <div className="cal-event__body">
        <p className="meta">
          <span className={settled ? "cal-certainty" : "cal-certainty cal-certainty--open"}>{certaintyLabel(e.certainty)}</span>
          <span className="text-ink-muted"> · {e.source}</span>
        </p>
        <h3 className="type-subsection">{keepLastWordsTogether(e.title)}</h3>
        {e.text && <p className="measure text-ink-muted">{keepLastWordsTogether(e.text)}</p>}
        {e.bills.length > 0 && (e.bills.length <= SHOWN ? <Bills bills={e.bills} /> : (
          <details className="cal-more">
            <summary className="link">Show the {e.bills.length.toLocaleString("en-US")} bills</summary>
            <Bills bills={e.bills} />
          </details>
        ))}
      </div>
    </li>
  );
}

function Bills({ bills }: { bills: CalendarEvent["bills"] }) {
  return (
    <ul className="cal-bills">
      {bills.map((b) => (
        <li key={b.key}>
          <Link href={b.href} className="toc-link font-semibold whitespace-nowrap">
            {b.identifier}
          </Link>{" "}
          <span className="type-official">{b.caption}</span>
        </li>
      ))}
    </ul>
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

/** A month at a glance, from tablets up; phones read the list under it. Each date links to its entry in the list. */
function MonthGrid({ month, events, today }: { month: MonthNav; events: CalendarEvent[]; today: string }) {
  const on = new Map<string, CalendarEvent[]>();
  for (const e of events) on.set(e.date, [...(on.get(e.date) ?? []), e]);
  return (
    <div className="cal-grid">
      <div className="cal-grid__nav">
        <Link href={month.prev.href} className="link">
          <span aria-hidden="true">← </span>
          {month.prev.label}
        </Link>
        <Link href={month.next.href} className="link">
          {month.next.label}
          <span aria-hidden="true"> →</span>
        </Link>
      </div>
      <table className="cal-table">
        <caption className="type-section">{month.name}</caption>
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
                  <td key={d} aria-current={d === today ? "date" : undefined}>
                    <span className="cal-table__day tabular-nums">{Number(d.slice(8))}</span>
                    {(on.get(d) ?? []).map((e) => (
                      <a key={e.id} href={`#${e.id}`} className="cal-table__event">
                        {e.certainty === "expected" || e.certainty === "conditional" ? <span className="cal-certainty--open">{certaintyLabel(e.certainty)}: </span> : null}
                        {e.title}
                      </a>
                    ))}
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
