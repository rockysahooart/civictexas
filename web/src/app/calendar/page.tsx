import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { CalendarView, type AgendaView } from "@/components/calendar/calendar-view";
import { DataUnavailable } from "@/components/notices";
import { CERTAINTY, EVENT_TYPES, TIERS, capBills, monthOf, shiftMonth } from "@/lib/calendar";
import { getCalendar, type CalendarChecks } from "@/lib/calendar-server";
import { DataUnavailableError } from "@/lib/db";
import { texasToday } from "@/lib/participation";
import { keepLastWordsTogether } from "@/lib/typography";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Calendar",
  description:
    "Texas legislative committee meetings, Sunset Commission hearings, deadlines, sessions and the days laws take effect, with how to take part and how certain each date is.",
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
/** Bills sent with a date; a day hundreds of laws take effect links the full official list instead. */
const MAX_BILLS = 60;

const CHECKED: Record<string, string> = {
  tlo_committee_notices: "Committee notices",
  tx_sunset: "Sunset Commission meetings",
  tlc_ftp_reports: "Laws’ effective dates",
};

function checkedLine(checks: CalendarChecks) {
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" }).format(new Date(iso));
  return checks.map((c) => `${CHECKED[c.source]}: ${c.checkedAt ? `checked ${fmt(c.checkedAt)}` : "not checked yet"}`).join(". ");
}

/**
 * The legislative calendar: the next date first, a month at a glance beside a chronological agenda, and for every
 * date its type, how certain it is, its details, how to take part and its official source. The month opens on the
 * current month (or the one asked for); the agenda lists what is ahead, or what came before.
 */
export default async function CalendarPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const today = texasToday();
  const view: AgendaView = one(raw.view) === "past" ? "past" : "upcoming";
  const asked = one(raw.month);
  const month = asked && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : monthOf(today);

  let calendar;
  try {
    calendar = await getCalendar(today);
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

  // What the page needs: everything ahead, the month shown, and the past when it is asked for.
  const events = capBills(
    calendar.events.filter((e) => e.date >= today || monthOf(e.date) === month || view === "past"),
    MAX_BILLS,
  );

  return (
    <div className="doc-flow">
      <PageHeader
        title="Calendar"
        lead={keepLastWordsTogether(
          "Committee meetings, Sunset Commission hearings, deadlines and the days laws take effect, from official notices and records. Each date says how certain it is, and how you can take part.",
        )}
      />
      <CalendarView
        events={events}
        today={today}
        view={view}
        month={{ month, prev: shiftMonth(month, -1), next: shiftMonth(month, 1) }}
        legend={
          <div className="cal-certainty-key">
            <h2 className="type-subsection">How certain each date is</h2>
            <dl>
              {TIERS.map((t) => (
                <div key={t.id} data-tier={t.id}>
                  <dt>
                    <span className="cal-tier-sample" aria-hidden="true" />
                    {t.label}
                  </dt>
                  <dd className="text-ink-muted">
                    {keepLastWordsTogether(
                      CERTAINTY.filter((c) => c.tier === t.id)
                        .map((c) => `${c.label}: ${c.text}`)
                        .join(" "),
                    )}
                  </dd>
                </div>
              ))}
              <div data-tier="cancelled">
                <dt>
                  <span className="cal-tier-sample" aria-hidden="true" />
                  Cancelled or rescheduled
                </dt>
                <dd className="text-ink-muted">{keepLastWordsTogether("As the meeting’s own notice says. A cancelled meeting stays on the calendar, struck through, so you know not to go.")}</dd>
              </div>
            </dl>
          </div>
        }
        sources={
          <div className="cal-sources">
            <h2 className="type-subsection">Where the dates come from</h2>
            <ul className="text-ink-muted">
              {EVENT_TYPES.map((t) => (
                <li key={t.id}>
                  <span className="font-semibold text-ink">{t.label}.</span> {keepLastWordsTogether(t.text)}
                </li>
              ))}
            </ul>
            <p className="meta text-ink-muted">
              {keepLastWordsTogether(
                `Committee notices are posted on Texas Legislature Online, usually days before a meeting; we check them every three hours, with the Sunset Commission’s meetings page. ${checkedLine(calendar.checks)}. Nothing is added to fill an empty month.`,
              )}{" "}
              <Link href="/transparency" className="link">
                Sources and methods
              </Link>
            </p>
          </div>
        }
      />
    </div>
  );
}
