import "server-only";
// Reads the calendar's dates from the Legislature's synced records and the published summaries, as the public role
// (read only). See calendar.ts for the rules and the source audit.
import { asPublic } from "./db";
import { calendarBill, hearingEvents, isoFromLong, lawEvents, proposalEvents, sessionEvents, sortEvents, type CalendarEvent, type SessionRow } from "./calendar";
import { keyDate, standingOf } from "./impact/edition";
import { getEdition } from "./impact/server";

type BillRow = { session_id: string; bill_type: string; bill_number: number; identifier: string; caption: string };

export async function getCalendar(today: string): Promise<CalendarEvent[]> {
  const [records, edition] = await Promise.all([
    asPublic(async (tx) => {
      const sessions = await tx<SessionRow[]>`
        select id, name, session_type, start_date::text, end_date::text from legislative_sessions`;
      // A meeting is dated the day it is held. The committee is the one the bill was referred to in that chamber,
      // when there is exactly one; otherwise the record doesn't say which.
      const hearings = await tx<(BillRow & { date: string; chamber: string; meeting: string; committee: string | null })[]>`
        select b.session_id, b.bill_type, b.bill_number, b.identifier, b.caption,
               a.action_date::text as date, a.actor::text as chamber,
               lower(substring(a.description from '^Scheduled for (public hearing|formal meeting)')) as meeting,
               (select case when count(distinct c.id) = 1 then min(c.name) end
                  from bill_committee_referrals r join committees c on c.id = r.committee_id
                 where r.bill_id = b.id and c.chamber::text = a.actor::text) as committee
        from bill_actions a join bills b on b.id = a.bill_id
        where a.action_date is not null
          and a.description ~* '^Scheduled for (public hearing|formal meeting)'`;
      const laws = await tx<(BillRow & { text: string })[]>`
        select b.session_id, b.bill_type, b.bill_number, b.identifier, b.caption, a.description as text
        from bills b join bill_actions a on a.bill_id = b.id
        where b.status in ('signed', 'became_law_without_signature')
          and a.description ilike 'Effective%'`;
      return { sessions, hearings, laws };
    }),
    getEdition(),
  ]);

  // "Effective on 9/1/25": the Legislature's words. "Effective immediately" and "See remarks" give no date.
  const lawDates = records.laws.flatMap((r) => {
    const m = r.text.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
    if (!m) return [];
    const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return [{ date: `${year}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`, bill: calendarBill(r) }];
  });

  const starts = new Map(records.sessions.map((s) => [s.id, s.start_date]));
  const proposals = edition.bills.flatMap((b) => {
    if (standingOf(b) !== "proposal") return [];
    const k = keyDate(b.analysis.effective);
    const date = k && isoFromLong(k.date);
    if (!k || !date) return [];
    return [{ date, kind: k.kind, awaitingVoters: b.status === "filed_with_secretary_of_state", notBefore: starts.get(b.session_id), bill: calendarBill(b) }];
  });

  return sortEvents([
    ...records.sessions.flatMap(sessionEvents),
    ...hearingEvents(records.hearings.filter((h) => h.meeting).map((h) => ({ date: h.date, chamber: h.chamber, committee: h.committee, meeting: h.meeting, bill: calendarBill(h) }))),
    ...lawEvents(lawDates),
    ...proposalEvents(proposals, today),
  ]);
}
