import "server-only";
// Reads the calendar's dates from the Legislature's synced records, the posted notices synced into calendar_events
// and the published summaries, as the public role (read only). See calendar.ts for the rules and the source audit.
import { asPublic } from "./db";
import {
  calendarBill,
  hearingEvents,
  isoFromLong,
  lawEvents,
  noticeEvents,
  officialBillUrl,
  proposalEvents,
  rulesDeadlineEvents,
  sessionEvents,
  sortEvents,
  withoutNoticedHearings,
  type CalendarBill,
  type CalendarEvent,
  type NoticeRow,
  type SessionRow,
} from "./calendar";
import { keyDate, standingOf } from "./impact/edition";
import { getEdition } from "./impact/server";

type BillRow = { session_id: string; bill_type: string; bill_number: number; identifier: string; caption: string };

/** When each calendar source was last read successfully. */
export type CalendarChecks = { source: string; checkedAt: string | null }[];

export async function getCalendar(today: string): Promise<{ events: CalendarEvent[]; checks: CalendarChecks }> {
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
      // Until the calendar_events migration is applied, the calendar shows what it showed before, without error.
      const [{ present }] = await tx<{ present: boolean }[]>`select to_regclass('public.calendar_events') is not null as present`;
      const notices = present
        ? await tx<NoticeRow[]>`
            select id, source_id, kind, session_id, chamber, body, meeting, starts_on::text, starts_at::text, time_note,
                   status, status_note, location, chair, agenda, bills, participation, documents, source_url
            from calendar_events`
        : [];
      // Every synced bill, so a bill a notice names links to its page here when there is one.
      const known = await tx<Pick<BillRow, "session_id" | "bill_type" | "bill_number" | "identifier" | "caption">[]>`
        select session_id, bill_type, bill_number, identifier, caption from bills`;
      const checks = await tx<{ source: string; checked_at: string | null }[]>`
        select source_id as source, max(finished_at)::text as checked_at from sync_runs
        where mode = 'calendar' and status in ('succeeded', 'partial') group by source_id`;
      return { sessions, hearings, laws, notices, known, checks };
    }),
    getEdition(),
  ]);

  const synced = new Map(records.known.map((b) => [`${b.session_id}-${b.identifier}`, b]));
  const bill = (session: string, identifier: string, caption?: string): CalendarBill => {
    const here = synced.get(`${session}-${identifier}`);
    if (here) return calendarBill(here);
    return { key: `${session}-${identifier}`, href: officialBillUrl(session, identifier), external: true, identifier, caption: caption ?? "" };
  };

  // "Effective on 9/1/25": the Legislature's words. "Effective immediately" and "See remarks" give no date.
  const fromHistories = records.laws.flatMap((r) => {
    const m = r.text.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
    if (!m) return [];
    const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return [{ date: `${year}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`, bill: calendarBill(r) }];
  });
  // The Council's reports cover every enacted law, synced here or not; a law in both is counted once.
  const fromReports = records.notices
    .filter((r) => r.kind === "effective")
    .flatMap((r) => r.bills.map((b) => ({ date: r.starts_on, bill: bill(b.session_id, b.identifier, b.caption), sourceUrl: r.source_url })));
  const reported = new Set(fromReports.map((l) => l.bill.key));

  const starts = new Map(records.sessions.map((s) => [s.id, s.start_date]));
  const proposals = edition.bills.flatMap((b) => {
    if (standingOf(b) !== "proposal") return [];
    const k = keyDate(b.analysis.effective);
    const date = k && isoFromLong(k.date);
    if (!k || !date) return [];
    return [{ date, kind: k.kind, awaitingVoters: b.status === "filed_with_secretary_of_state", notBefore: starts.get(b.session_id), bill: calendarBill(b) }];
  });

  const notices = noticeEvents(records.notices, bill);
  const histories = hearingEvents(records.hearings.filter((h) => h.meeting).map((h) => ({ date: h.date, chamber: h.chamber, committee: h.committee, meeting: h.meeting, bill: calendarBill(h) })));

  const events = sortEvents([
    ...records.sessions.flatMap(sessionEvents),
    ...records.sessions.flatMap(rulesDeadlineEvents),
    ...notices,
    ...withoutNoticedHearings(histories, notices),
    ...lawEvents([...fromReports, ...fromHistories.filter((l) => !reported.has(l.bill.key))]),
    ...proposalEvents(proposals, today),
  ]);
  const checks: CalendarChecks = ["tlo_committee_notices", "tx_sunset", "tlc_ftp_reports"].map((source) => ({
    source,
    checkedAt: records.checks.find((c) => c.source === source)?.checked_at ?? null,
  }));
  return { events, checks };
}
