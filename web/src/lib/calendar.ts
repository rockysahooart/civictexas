// The legislative calendar: every date the site can stand behind, each marked with how certain it is. Pure functions
// only, so the rules are tested (calendar.test.ts); calendar-server.ts reads the records.
//
// Sources, audited December 2026 (docs/calendar.md):
// - The Legislature's own records, as synced: session start and end dates, "Scheduled for public hearing / formal
//   meeting" entries in bill histories (dated the day of the meeting), and "Effective on …" entries for enacted bills.
// - Dates set by law and counted from a session's start or end (Texas Constitution and Government Code).
// - Dates stated in bills' text, as their reviewed summaries record them: these apply only if the bill passes.
// Committee meeting notices published ahead of time (Texas Legislature Online's RSS) aren't synced yet; until they
// are, the calendar lists only meetings already in a bill's history.
import { sessionPhrase } from "./participation";
import { billSlug } from "./search-params";

export type Certainty = "official" | "law" | "expected" | "conditional";

/** How sure a date is, as a reader sees it. Order matters: the legend lists them from most to least certain. */
export const CERTAINTY: { id: Certainty; label: string; text: string }[] = [
  { id: "official", label: "Official record", text: "Recorded by the Legislature: a session’s dates, a scheduled meeting, a law’s effective date." },
  { id: "law", label: "Set by law", text: "Fixed by the Texas Constitution or state law, counted from a session’s recorded start or end." },
  { id: "expected", label: "Expected", text: "Set by law, but counted from the day the session is due to end. It moves if the session ends early." },
  { id: "conditional", label: "If passed", text: "A date stated in a bill’s text. It applies only if the bill passes." },
];
export const certaintyLabel = (c: Certainty) => CERTAINTY.find((x) => x.id === c)!.label;

export type EventKind = "session" | "deadline" | "hearing" | "effective" | "election";

export type CalendarBill = {
  /** `${session_id}-${identifier}`, as the front page keys bills. */
  key: string;
  href: string;
  identifier: string;
  caption: string;
};

export type CalendarEvent = {
  id: string;
  /** YYYY-MM-DD, a Texas date. */
  date: string;
  kind: EventKind;
  certainty: Certainty;
  title: string;
  text?: string;
  /** Where the date comes from, in a few words. */
  source: string;
  /** The bills a date belongs to. Empty for dates that apply to everyone (a session, a deadline). */
  bills: CalendarBill[];
};

export const calendarBill = (b: { session_id: string; bill_type: string; bill_number: number; identifier: string; caption: string }): CalendarBill => ({
  key: `${b.session_id}-${b.identifier}`,
  href: `/bills/${b.session_id}/${billSlug(b.bill_type, b.bill_number)}`,
  identifier: b.identifier,
  caption: b.caption,
});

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
    text: "Bills filed later can be taken up only by a four-fifths vote, except local bills, emergency appropriations and emergencies the Governor declares.",
    source: "Texas Constitution, art. III, sec. 5; House and Senate rules",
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
          bills: [],
        },
    {
      id: `${s.id}-veto`,
      date: addDays(end, 20),
      kind: "deadline",
      certainty: counted,
      title: "Last day for the Governor to veto bills",
      text: "For bills sent in a session’s final days, the Governor has until 20 days after it ends to veto. A bill not vetoed becomes law.",
      source: "Texas Constitution, art. IV, sec. 14",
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
      bills: [],
    },
  );
  return out;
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

/** Enacted bills' effective dates from their official histories, one event per day. */
export function lawEvents(laws: { date: string; bill: CalendarBill }[]): CalendarEvent[] {
  return [...groupBy(laws, (l) => l.date).entries()].map(([date, group]) => {
    const bills = [...new Map(group.map((g) => [g.bill.key, g.bill])).values()].sort(byIdentifier);
    return {
      id: `laws-${date}`,
      date,
      kind: "effective" as const,
      certainty: "official" as const,
      title: bills.length === 1 ? "A new law takes effect" : `${bills.length.toLocaleString("en-US")} new laws take effect`,
      source: "Bill histories: “Effective on …”",
      bills,
    };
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
