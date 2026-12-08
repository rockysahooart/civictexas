import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { CalendarView, type CalendarMode } from "@/components/calendar/calendar-view";
import { DataUnavailable } from "@/components/notices";
import { CERTAINTY, monthOf, monthName, shiftMonth } from "@/lib/calendar";
import { getCalendar } from "@/lib/calendar-server";
import { DataUnavailableError } from "@/lib/db";
import { texasToday } from "@/lib/participation";
import { keepLastWordsTogether } from "@/lib/typography";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Calendar",
  description: "Texas legislative sessions, deadlines, committee hearings and the days laws take effect, each marked with how certain it is.",
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * The legislative calendar: what is on the record, what the law sets, what is expected and what applies only if a
 * bill passes, each said in words. Upcoming dates by default; the past, and a month at a time, by address. A visitor
 * can narrow it to the bills relevant to what they chose on For you, in their browser (CalendarView).
 */
export default async function CalendarPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const today = texasToday();
  const asked = one(raw.view);
  const mode: CalendarMode = asked === "past" || asked === "month" ? asked : "upcoming";

  let events;
  try {
    events = await getCalendar(today);
  } catch (error) {
    if (error instanceof DataUnavailableError)
      return (
        <div className="doc-flow">
          <PageHeader title="Calendar" />
          <DataUnavailable />
        </div>
      );
    throw error;
  }

  // A month view opens on the month asked for, else the month of the next date on the calendar.
  const askedMonth = one(raw.month);
  const next = events.find((e) => e.date >= today);
  const month = askedMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(askedMonth) ? askedMonth : monthOf(next?.date ?? today);

  const shown =
    mode === "upcoming"
      ? events.filter((e) => e.date >= today)
      : mode === "past"
        ? events.filter((e) => e.date < today).reverse()
        : events.filter((e) => monthOf(e.date) === month);

  const views: { mode: CalendarMode; href: string; label: string }[] = [
    { mode: "upcoming", href: "/calendar", label: "Upcoming" },
    { mode: "month", href: `/calendar?view=month&month=${month}`, label: "By month" },
    { mode: "past", href: "/calendar?view=past", label: "Past" },
  ];

  return (
    <div className="doc-flow">
      <PageHeader
        title="Calendar"
        lead={keepLastWordsTogether(
          "Sessions, deadlines, committee hearings and the days laws take effect. Each date says how certain it is: on the record, set by law, expected, or only if a bill passes.",
        )}
      />
      <CalendarView
        events={shown}
        mode={mode}
        today={today}
        month={
          mode === "month"
            ? {
                month,
                name: monthName(month),
                prev: { href: `/calendar?view=month&month=${shiftMonth(month, -1)}`, label: monthName(shiftMonth(month, -1)) },
                next: { href: `/calendar?view=month&month=${shiftMonth(month, 1)}`, label: monthName(shiftMonth(month, 1)) },
              }
            : undefined
        }
        nav={
          <nav aria-label="Calendar views" className="cal-views">
            <ul>
              {views.map((v) => (
                <li key={v.mode}>
                  <Link href={v.href} className="link" aria-current={v.mode === mode ? "page" : undefined}>
                    {v.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        }
        legend={
          <div className="cal-legend">
            <h2 className="type-subsection">How certain each date is</h2>
            <dl>
              {CERTAINTY.map((c) => (
                <div key={c.id}>
                  <dt>{c.label}</dt>
                  <dd className="text-ink-muted">{keepLastWordsTogether(c.text)}</dd>
                </div>
              ))}
            </dl>
          </div>
        }
        sources={
          <p className="text-ink-muted">
            {keepLastWordsTogether(
              "From the Legislature’s records as we sync them, the Texas Constitution and state law, and bills’ text as our reviewed summaries record it. Committee notices published before a meeting aren’t included yet: check the committee’s page for times and rooms.",
            )}{" "}
            <Link href="/transparency" className="link">
              Sources
            </Link>
          </p>
        }
      />
    </div>
  );
}
