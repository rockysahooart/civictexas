// The legislative calendar: every date the site can stand behind, each marked with how certain it is. Pure functions
// only, so the rules are tested (calendar.test.ts); calendar-server.ts reads the records.
//
// Sources, audited December 2026 (docs/calendar.md):
// - The Legislature's own records, as synced: session start and end dates, "Scheduled for public hearing / formal
//   meeting" entries in bill histories (dated the day of the meeting), and "Effective on …" entries for enacted bills.
// - Committee meeting notices posted on Texas Legislature Online (House, Senate, joint; interim hearings too), the
//   Sunset Advisory Commission's meetings page, and the Texas Legislative Council's reports of enacted laws' effective
//   dates, synced into calendar_events (ingestion/civictexas_ingest/calendar_sources.py).
// - Dates set by law and counted from a session's start or end (Texas Constitution and Government Code).
// - End-of-session deadlines set by the House and Senate rules, counted by session day as the last session's rules
//   set them: tentative until the new Legislature adopts its rules.
// - Dates stated in bills' text, as their reviewed summaries record them: these apply only if the bill passes.
// Nothing is added to fill an empty month: a month with nothing on the record shows nothing.
import { sessionPhrase } from "./participation";
import { billSlug } from "./search-params";

export type Certainty = "official" | "law" | "expected" | "tentative" | "conditional";

/** What a reader needs to know first about a date: will it happen? */
export type Tier = "confirmed" | "tentative" | "conditional";

/** How sure a date is, as a reader sees it. Order matters: the key lists them from most to least certain. */
export const CERTAINTY: { id: Certainty; tier: Tier; label: string; text: string }[] = [
  { id: "official", tier: "confirmed", label: "Official record", text: "Posted or recorded by the Legislature or the Sunset Commission: a meeting notice, a session’s dates, a law’s effective date." },
  { id: "law", tier: "confirmed", label: "Set by law", text: "Fixed by the Texas Constitution or state law, counted from a session’s recorded start or end." },
  { id: "expected", tier: "tentative", label: "Expected", text: "Set by law, but counted from the day the session is due to end. It moves if the session ends early." },
  { id: "tentative", tier: "tentative", label: "Tentative", text: "A schedule given for planning, such as deadlines under the last session’s House and Senate rules. Each new Legislature adopts its own rules, so these can change." },
  { id: "conditional", tier: "conditional", label: "Conditional", text: "Happens only if something else does first: a bill passes, or a meeting has unfinished business." },
];
export const TIERS: { id: Tier; label: string; text: string }[] = [
  { id: "confirmed", label: "Confirmed", text: "On the official record or fixed by law." },
  { id: "tentative", label: "Tentative", text: "Planned or expected; it can move." },
  { id: "conditional", label: "Conditional", text: "Only if something else happens first." },
];
export const certaintyLabel = (c: Certainty) => CERTAINTY.find((x) => x.id === c)!.label;
export const tierOf = (c: Certainty): Tier => CERTAINTY.find((x) => x.id === c)!.tier;
export const tierLabel = (t: Tier) => TIERS.find((x) => x.id === t)!.label;

export type EventKind = "session" | "deadline" | "hearing" | "sunset" | "effective" | "election";

/**
 * Event types, in the order the key lists them. Each has its own restrained colour (globals.css, --ev-*), and its
 * name is always printed beside it: colour is never the only way to tell one type from another.
 */
export const EVENT_TYPES: { id: EventKind; label: string; short: string; text: string }[] = [
  { id: "hearing", label: "Committee meetings", short: "Committee", text: "House, Senate and joint committee hearings and formal meetings, from their posted notices." },
  { id: "sunset", label: "Sunset Commission", short: "Sunset", text: "Meetings of the Sunset Advisory Commission, which reviews whether state agencies should continue, and its comment deadlines." },
  { id: "deadline", label: "Deadlines", short: "Deadline", text: "Last days to file, pass or veto bills, set by the Constitution or by House and Senate rules." },
  { id: "effective", label: "Laws take effect", short: "Law", text: "The days enacted laws take effect, and the dates bills would take effect if passed." },
  { id: "session", label: "Sessions", short: "Session", text: "When the Legislature meets." },
  { id: "election", label: "Elections", short: "Election", text: "Constitutional amendment elections." },
];
export const typeOf = (k: EventKind) => EVENT_TYPES.find((t) => t.id === k)!;

/** A meeting's own status, as its notice gives it. */
export type MeetingStatus = "cancelled" | "rescheduled" | "revised";
export const STATUS_LABELS: Record<MeetingStatus, string> = { cancelled: "Cancelled", rescheduled: "Rescheduled", revised: "Revised notice" };

export type CalendarBill = {
  /** `${session_id}-${identifier}`, as the front page keys bills. */
  key: string;
  /** This site's page for the bill, or its official record when the bill isn't synced here. */
  href: string;
  external?: boolean;
  identifier: string;
  caption: string;
};

export type Link = { label: string; url: string };
/** How to take part, in the source's own words; a link when the source gives one. */
export type Participation = { text?: string; label?: string; url?: string };

export type CalendarEvent = {
  id: string;
  /** YYYY-MM-DD, a Texas date. */
  date: string;
  kind: EventKind;
  certainty: Certainty;
  title: string;
  /** A shorter title for a day in the month grid, when the title is long. The full title is one click away. */
  short?: string;
  text?: string;
  /** Where the date comes from, in a few words. */
  source: string;
  /** The official page or text the date comes from. */
  sourceUrl?: string;
  /** The bills a date belongs to. Empty for dates that apply to everyone (a session, a deadline). */
  bills: CalendarBill[];
  /** How many bills there are in all, when only some are sent (a day thousands of laws take effect). */
  billsTotal?: number;
  /** A meeting's own details, from its notice. */
  body?: string;
  time?: string;
  timeNote?: string;
  location?: string;
  chair?: string;
  status?: MeetingStatus;
  /** The source's words for a status or condition ("Meeting on December 16 ONLY if …"). */
  statusNote?: string;
  agenda?: string[];
  participation?: Participation[];
  documents?: Link[];
};

export const calendarBill = (b: { session_id: string; bill_type: string; bill_number: number; identifier: string; caption: string }): CalendarBill => ({
  key: `${b.session_id}-${b.identifier}`,
  href: `/bills/${b.session_id}/${billSlug(b.bill_type, b.bill_number)}`,
  identifier: b.identifier,
  caption: b.caption,
});

/** The official history of a bill the site doesn't sync ("89R", "HB 12"), on Texas Legislature Online. */
export const officialBillUrl = (session: string, identifier: string) =>
  `https://capitol.texas.gov/BillLookup/History.aspx?LegSess=${encodeURIComponent(session)}&Bill=${identifier.replace(/\s+/g, "")}`;

/* ---- Dates ------------------------------------------------------------------------------------------------- */

const asDate = (iso: string) => new Date(`${iso}T12:00:00Z`);
const asIso = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(iso: string, days: number): string {
  const d = asDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return asIso(d);
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "September 1, 2027" -> "2027-09-01". */
export function isoFromLong(text: string): string | null {
  const m = text.match(/^([A-Z][a-z]+) (\d{1,2}), (\d{4})$/);
  const month = m ? MONTHS.indexOf(m[1]) : -1;
  if (!m || month < 0) return null;
  return `${m[3]}-${String(month + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}

/** "2027-01" for a date. */
export const monthOf = (iso: string) => iso.slice(0, 7);

/** "January 2027". */
export function monthName(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

/** The weeks of a month, Sunday first, as YYYY-MM-DD or null for days outside it. */
export function monthWeeks(month: string): (string | null)[][] {
  const first = asDate(`${month}-01`);
  const days: (string | null)[] = Array.from({ length: first.getUTCDay() }, () => null);
  for (let d = first; monthOf(asIso(d)) === month; d = asDate(addDays(asIso(d), 1))) days.push(asIso(d));
  while (days.length % 7) days.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  return weeks;
}

/* ---- Sessions and the deadlines the law counts from them ---------------------------------------------------- */

export type SessionRow = {
  id: string;
  name: string;
  session_type: string;
  start_date: string | null;
  end_date: string | null;
};

const CONSTITUTION_III = "https://statutes.capitol.texas.gov/Docs/CN/htm/CN.3.htm";
const CONSTITUTION_IV = "https://statutes.capitol.texas.gov/Docs/CN/htm/CN.4.htm";
const GOVERNMENT_CODE_301 = "https://statutes.capitol.texas.gov/Docs/GV/htm/GV.301.htm";

/** A regular session lasts at most 140 days (Texas Constitution, art. III, sec. 24): day 140 is start + 139. */
export const DAY_140 = 139;

/**
 * A session's dates. A regular session adds the deadlines the law counts from its start, and from its end: the
 * recorded end when there is one ("Set by law"), otherwise day 140 ("Expected").
 */
export function sessionEvents(s: SessionRow): CalendarEvent[] {
  if (!s.start_date) return [];
  const phrase = sessionPhrase(s.name).replace(/'/g, "’");
  const regular = s.session_type === "regular";
  const out: CalendarEvent[] = [
    {
      id: `${s.id}-start`,
      date: s.start_date,
      kind: "session",
      certainty: "official",
      title: `The ${phrase} begins`,
      text: regular ? "Regular sessions begin at noon on the second Tuesday in January of odd-numbered years (Government Code, sec. 301.001)." : undefined,
      source: "Legislature’s session record",
      sourceUrl: regular ? GOVERNMENT_CODE_301 : undefined,
      bills: [],
    },
  ];
  if (!regular) {
    if (s.end_date)
      out.push({ id: `${s.id}-end`, date: s.end_date, kind: "session", certainty: "official", title: `The ${phrase} ends`, source: "Legislature’s session record", bills: [] });
    return out;
  }
  out.push({
    id: `${s.id}-filing`,
    date: addDays(s.start_date, 59),
    kind: "deadline",
    certainty: "law",
    title: "Day 60: last day to file most bills",
    short: "Day 60: bill filing deadline",
    text: "Bills filed later can be taken up only by a four-fifths vote, except local bills, emergency appropriations and emergencies the Governor declares.",
    source: "Texas Constitution, art. III, sec. 5; House and Senate rules",
    sourceUrl: CONSTITUTION_III,
    bills: [],
  });
  const end = s.end_date ?? addDays(s.start_date, DAY_140);
  const counted: Certainty = s.end_date ? "law" : "expected";
  out.push(
    s.end_date
      ? { id: `${s.id}-end`, date: s.end_date, kind: "session", certainty: "official", title: `The ${phrase} ends`, source: "Legislature’s session record", bills: [] }
      : {
          id: `${s.id}-end`,
          date: end,
          kind: "session",
          certainty: "law",
          title: "Day 140: the regular session must end",
          text: "A regular session lasts no more than 140 days. The Governor can call special sessions of up to 30 days.",
          source: "Texas Constitution, art. III, secs. 24 and 40",
          sourceUrl: CONSTITUTION_III,
          bills: [],
        },
    {
      id: `${s.id}-veto`,
      date: addDays(end, 20),
      kind: "deadline",
      certainty: counted,
      title: "Last day for the Governor to veto bills",
      short: "Veto deadline",
      text: "For bills sent in a session’s final days, the Governor has until 20 days after it ends to veto. A bill not vetoed becomes law.",
      source: "Texas Constitution, art. IV, sec. 14",
      sourceUrl: CONSTITUTION_IV,
      bills: [],
    },
    {
      id: `${s.id}-91`,
      date: addDays(end, 91),
      kind: "effective",
      certainty: counted,
      title: "Earliest day most new laws can take effect",
      text: "A law takes effect no sooner than 90 days after the session ends, unless two-thirds of each chamber vote for an earlier date. Many bills set a later date of their own.",
      source: "Texas Constitution, art. III, sec. 39",
      sourceUrl: CONSTITUTION_III,
      bills: [],
    },
  );
  return out;
}

/*
 * End-of-session deadlines set by the House and Senate rules, by session day. The days are those of the 89th
 * Legislature's rules, as the Legislative Reference Library's 2025 deadline calendar dates them (day 1 was
 * January 14, 2025: May 12 was day 119, May 15 day 122, May 28 day 135, June 1 day 139). Each Legislature adopts
 * its own rules early in its session, so for a session that hasn't recorded its end these are tentative.
 */
const LRL_DEADLINES_MAY_5 = "https://www.lrl.texas.gov/whatsNew/client/index.cfm/2025/5/5/Bill-Statistics--Upcoming-Deadlines-May-5-2025";
const LRL_DEADLINES_MAY_19 = "https://www.lrl.texas.gov/whatsNew/client/index.cfm/2025/5/19/Bill-Statistics--Upcoming-Deadlines-May-19-2025";
export const RULES_DEADLINES: { day: number; id: string; title: string; short: string; sourceUrl: string }[] = [
  { day: 119, id: "house-committees", short: "House committees: last day to report House bills", title: "Last day for House committees to report House bills and joint resolutions", sourceUrl: LRL_DEADLINES_MAY_5 },
  { day: 122, id: "house-second", short: "House: last day for House bills, second reading", title: "Last day for the House to consider House bills and joint resolutions on second reading", sourceUrl: LRL_DEADLINES_MAY_5 },
  { day: 123, id: "house-third", short: "House: last day for House bills, third reading", title: "Last day for the House to consider House bills and joint resolutions on third reading, and consent House bills", sourceUrl: LRL_DEADLINES_MAY_5 },
  { day: 134, id: "house-senate-second", short: "House: last day for Senate bills, second reading", title: "Last day for the House to consider Senate bills and joint resolutions on second reading", sourceUrl: LRL_DEADLINES_MAY_19 },
  { day: 135, id: "house-senate-third", short: "House: last day for Senate bills, third reading", title: "Last day for the House to consider Senate bills and joint resolutions on third reading, and local and consent Senate bills", sourceUrl: LRL_DEADLINES_MAY_19 },
  { day: 135, id: "senate-all", short: "Senate: last day to consider bills", title: "Last day for the Senate to consider all bills and joint resolutions on second or third reading", sourceUrl: LRL_DEADLINES_MAY_19 },
  { day: 137, id: "house-amendments", short: "House: last day to act on Senate amendments", title: "Last day for the House to act on Senate amendments", sourceUrl: LRL_DEADLINES_MAY_19 },
  { day: 139, id: "conference", short: "Last day to adopt conference reports", title: "Last day for the House and Senate to adopt conference committee reports", sourceUrl: LRL_DEADLINES_MAY_19 },
];

/** A regular session's rules deadlines, while it hasn't recorded its end (afterwards they are history). */
export function rulesDeadlineEvents(s: SessionRow): CalendarEvent[] {
  if (s.session_type !== "regular" || !s.start_date || s.end_date) return [];
  return RULES_DEADLINES.map((d) => ({
    id: `${s.id}-rules-${d.id}`,
    date: addDays(s.start_date!, d.day - 1),
    kind: "deadline" as const,
    certainty: "tentative" as const,
    title: `Day ${d.day}: ${d.title.charAt(0).toLowerCase()}${d.title.slice(1)}`,
    short: d.short,
    text: "Counted by session day as the last session’s House and Senate rules set it. The new Legislature adopts its own rules in January, so the date can change.",
    source: "House and Senate rules of the 89th Legislature (Legislative Reference Library)",
    sourceUrl: d.sourceUrl,
    bills: [],
  }));
}

/* ---- Dates from bills ---------------------------------------------------------------------------------------- */

export type HearingRow = {
  date: string;
  chamber: string;
  committee: string | null;
  /** "public hearing" or "formal meeting", from "Scheduled for … on". */
  meeting: string;
  bill: CalendarBill;
};

const CHAMBER: Record<string, string> = { house: "House", senate: "Senate" };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const byIdentifier = (a: CalendarBill, b: CalendarBill) => a.key.localeCompare(b.key, "en", { numeric: true });

function groupBy<T>(items: T[], key: (t: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const t of items) {
    const k = key(t);
    const list = out.get(k);
    if (list) list.push(t);
    else out.set(k, [t]);
  }
  return out;
}

/** Committee meetings in bills' official histories, one event per committee, kind of meeting and day. */
export function hearingEvents(rows: HearingRow[]): CalendarEvent[] {
  return [...groupBy(rows, (r) => `${r.date}|${r.chamber}|${r.committee ?? ""}|${r.meeting}`).values()].map((group) => {
    const r = group[0];
    const chamber = CHAMBER[r.chamber] ?? "Legislative";
    const who = r.committee ? `${chamber} ${r.committee} Committee` : `A ${chamber} committee`;
    const meeting = r.meeting === "formal meeting" ? "Formal meeting" : "Public hearing";
    return {
      id: `hearing-${r.date}-${r.chamber}-${r.committee ?? "committee"}-${r.meeting}`.replace(/[^\w-]+/g, "-"),
      date: r.date,
      kind: "hearing" as const,
      certainty: "official" as const,
      title: r.committee ? `${meeting}: ${who}` : `${meeting} in a ${chamber} committee`,
      text: `Scheduled for ${plural(group.length, "bill", "bills")}. The record doesn’t give a time or room; the committee’s notice does.`,
      source: "Bill histories: “Scheduled for …”",
      bills: [...new Map(group.map((g) => [g.bill.key, g.bill])).values()].sort(byIdentifier),
    };
  });
}

/**
 * Enacted bills' effective dates, one event per day: from synced bill histories ("Effective on …") and from the
 * Texas Legislative Council's reports of signed laws (`sourceUrl`), each law counted once.
 */
export function lawEvents(laws: { date: string; bill: CalendarBill; sourceUrl?: string }[]): CalendarEvent[] {
  return [...groupBy(laws, (l) => l.date).entries()].map(([date, group]) => {
    const bills = [...new Map(group.map((g) => [g.bill.key, g.bill])).values()].sort(byIdentifier);
    const report = group.find((g) => g.sourceUrl)?.sourceUrl;
    return {
      id: `laws-${date}`,
      date,
      kind: "effective" as const,
      certainty: "official" as const,
      title: bills.length === 1 ? "A new law takes effect" : `${bills.length.toLocaleString("en-US")} new laws take effect`,
      source: report ? "Texas Legislative Council: laws signed, with their effective dates" : "Bill histories: “Effective on …”",
      sourceUrl: report,
      bills,
    };
  });
}

/* ---- Meetings and notices (calendar_events) ----------------------------------------------------------------- */

/** A calendar_events row, as the public reads it. */
export type NoticeRow = {
  id: string;
  source_id: string;
  kind: "hearing" | "sunset" | "effective";
  session_id: string | null;
  chamber: string | null;
  body: string;
  meeting: string | null;
  starts_on: string;
  /** "HH:MM:SS", Texas time. */
  starts_at: string | null;
  time_note: string | null;
  status: "scheduled" | "revised" | "rescheduled" | "cancelled" | "tentative" | "conditional";
  status_note: string | null;
  location: string | null;
  chair: string | null;
  agenda: string[];
  bills: { session_id: string; identifier: string; caption?: string }[];
  participation: Participation[];
  documents: Link[];
  source_url: string;
};

/** "14:30:00" -> "2:30 p.m." */
export function clockTime(hms: string): string {
  const [h, m] = hms.split(":").map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${h < 12 ? "a.m." : "p.m."}`;
}

const SOURCE_NAMES: Record<string, string> = {
  tlo_committee_notices: "Committee meeting notice, Texas Legislature Online",
  tx_sunset: "Sunset Advisory Commission meetings page",
};

/**
 * Posted meetings and Sunset Commission dates. `bill` resolves a bill the notice names to this site's page when the
 * bill is synced here, otherwise to its official record.
 */
export function noticeEvents(rows: NoticeRow[], bill: (session: string, identifier: string, caption?: string) => CalendarBill): CalendarEvent[] {
  return rows
    .filter((r) => r.kind !== "effective")
    .map((r) => {
      const meeting = r.meeting ?? (r.kind === "sunset" ? "Commission meeting" : "Committee meeting");
      const certainty: Certainty = r.status === "tentative" ? "tentative" : r.status === "conditional" ? "conditional" : "official";
      const status = r.status === "cancelled" || r.status === "rescheduled" || r.status === "revised" ? r.status : undefined;
      return {
        id: r.id,
        date: r.starts_on,
        kind: r.kind,
        certainty,
        title: r.kind === "sunset" ? `Sunset Commission: ${meeting.charAt(0).toLowerCase()}${meeting.slice(1)}` : `${meeting}: ${r.body}`,
        source: SOURCE_NAMES[r.source_id] ?? "Official notice",
        sourceUrl: r.source_url,
        bills: r.bills.map((b) => bill(b.session_id, b.identifier, b.caption)).sort(byIdentifier),
        body: r.body,
        time: r.starts_at ? clockTime(r.starts_at) : undefined,
        timeNote: r.time_note ?? undefined,
        location: r.location ?? undefined,
        chair: r.chair ?? undefined,
        status,
        statusNote: r.status_note ?? undefined,
        agenda: r.agenda,
        participation: r.participation,
        documents: r.documents,
      };
    });
}

/**
 * Meetings found only in bill histories ("Scheduled for public hearing") give way to the posted notice of the same
 * meeting: same day and chamber, and the notice names one of the same bills. The notice has the time, place and
 * agenda; the history only the day.
 */
export function withoutNoticedHearings(fromHistories: CalendarEvent[], notices: CalendarEvent[]): CalendarEvent[] {
  return fromHistories.filter((h) => {
    const chamber = h.id.split("-")[4];
    return !notices.some(
      (n) =>
        n.kind === "hearing" &&
        n.date === h.date &&
        n.body?.toLowerCase().startsWith(chamber ?? "") &&
        n.bills.some((b) => h.bills.some((x) => x.key === b.key)),
    );
  });
}

export type ProposalDate = {
  /** YYYY-MM-DD. */
  date: string;
  kind: "effective" | "election";
  /** Passed by the Legislature and waiting for voters: the election is set, not conditional. */
  awaitingVoters: boolean;
  /** The bill's session's first day, when known: a bill can't pass, so its date can't apply, before then. */
  notBefore?: string | null;
  bill: CalendarBill;
};

/**
 * Dates stated in proposals' text, one event per day and kind. Dates already past, or before the bill's session
 * meets, are left out: they can't apply.
 */
export function proposalEvents(dates: ProposalDate[], today: string): CalendarEvent[] {
  const out: CalendarEvent[] = [];
  const upcoming = dates.filter((d) => d.date >= today && (!d.notBefore || d.date >= d.notBefore));
  for (const [k, group] of groupBy(upcoming, (d) => `${d.date}|${d.kind}|${d.awaitingVoters}`)) {
    const [date, kind] = k.split("|") as [string, "effective" | "election"];
    const set = group[0].awaitingVoters;
    const bills = [...new Map(group.map((g) => [g.bill.key, g.bill])).values()].sort(byIdentifier);
    const n = bills.length;
    out.push(
      kind === "election"
        ? {
            id: `amendments-${date}-${set ? "set" : "if"}`,
            date,
            kind,
            certainty: set ? "official" : "conditional",
            title: set
              ? `Voters decide on ${plural(n, "constitutional amendment", "constitutional amendments")}`
              : `Voters would decide on ${plural(n, "proposed amendment", "proposed amendments")}`,
            text: set
              ? "Passed by the Legislature. The election date is the one the resolution sets."
              : "Only if two-thirds of each chamber pass the resolution. The date is the one its text sets.",
            source: set ? "Resolution text, as our reviewed summary records it" : "Bill text, as our reviewed summaries record it",
            bills,
          }
        : {
            id: `proposals-${date}`,
            date,
            kind,
            certainty: "conditional",
            title: `${plural(n, "bill", "bills")} would take effect`,
            text: "The date each bill’s text gives. It applies only if the bill passes.",
            source: "Bill text, as our reviewed summaries record it",
            bills,
          },
    );
  }
  return out;
}

/* ---- The calendar --------------------------------------------------------------------------------------------- */

const KIND_ORDER: EventKind[] = ["session", "deadline", "hearing", "effective", "election"];
const CERTAINTY_ORDER: Certainty[] = CERTAINTY.map((c) => c.id);

export function sortEvents(events: CalendarEvent[]): CalendarEvent[] {
  return [...events].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      CERTAINTY_ORDER.indexOf(a.certainty) - CERTAINTY_ORDER.indexOf(b.certainty) ||
      KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
      a.title.localeCompare(b.title),
  );
}

/**
 * Only what concerns the given bills: a bill's dates keep just those bills (and go when none is left); dates that
 * apply to everyone, such as a session or a deadline, stay.
 */
export function forBills(events: CalendarEvent[], keys: ReadonlySet<string>): CalendarEvent[] {
  const out: CalendarEvent[] = [];
  for (const e of events) {
    if (e.bills.length === 0) {
      out.push(e);
      continue;
    }
    const bills = e.bills.filter((b) => keys.has(b.key));
    if (bills.length === 0) continue;
    out.push(bills.length === e.bills.length ? e : { ...e, bills, title: retitle(e, bills.length) });
  }
  return out;
}

/** A bill-count title, recounted after filtering. */
function retitle(e: CalendarEvent, n: number): string {
  if (e.id.startsWith("laws-")) return n === 1 ? "A new law takes effect" : `${n.toLocaleString("en-US")} new laws take effect`;
  if (e.id.startsWith("proposals-")) return `${plural(n, "bill", "bills")} would take effect`;
  if (e.id.startsWith("amendments-"))
    return e.certainty === "official"
      ? `Voters decide on ${plural(n, "constitutional amendment", "constitutional amendments")}`
      : `Voters would decide on ${plural(n, "proposed amendment", "proposed amendments")}`;
  return e.title;
}

/** Events grouped by month, in order. */
export function byMonth(events: CalendarEvent[]): { month: string; events: CalendarEvent[] }[] {
  return [...groupBy(events, (e) => monthOf(e.date)).entries()].map(([month, list]) => ({ month, events: list }));
}

/** The title for a day in the month grid: a meeting by its committee, a long deadline by its short form. */
export function shortTitle(e: CalendarEvent): string {
  if (e.short) return e.short;
  if (e.kind === "hearing" && e.body) return e.body.replace(/^(House|Senate|Joint) Committee on /, "$1 ");
  if (e.kind === "hearing") return e.title.replace(/^(Public hearing|Formal meeting): /, "").replace(/ Committee$/, "");
  // The type label already says Sunset: "Public hearing and decisions", "Written comments due".
  if (e.kind === "sunset") {
    const rest = e.title.replace(/^Sunset Commission: /, "");
    return rest.charAt(0).toUpperCase() + rest.slice(1);
  }
  return e.title;
}

/** At most `max` bills per date in what is sent to the browser; the total is kept, and the source lists them all. */
export function capBills(events: CalendarEvent[], max: number): CalendarEvent[] {
  return events.map((e) => (e.bills.length > max ? { ...e, bills: e.bills.slice(0, max), billsTotal: e.bills.length } : e));
}
