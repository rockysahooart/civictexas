import { describe, expect, it } from "vitest";
import {
  addDays,
  byMonth,
  calendarBill,
  capBills,
  clockTime,
  noticeEvents,
  rulesDeadlineEvents,
  shortTitle,
  tierOf,
  withoutNoticedHearings,
  type NoticeRow,
  forBills,
  hearingEvents,
  isoFromLong,
  lawEvents,
  monthWeeks,
  proposalEvents,
  sessionEvents,
  shiftMonth,
  sortEvents,
} from "./calendar";

const bill = (identifier: string, session = "90R") =>
  calendarBill({ session_id: session, bill_type: identifier.split(" ")[0], bill_number: Number(identifier.split(" ")[1]), identifier, caption: `Relating to ${identifier}` });

describe("session dates", () => {
  it("count the 89th Legislature's known deadlines from its recorded start and end", () => {
    const events = sessionEvents({ id: "89R", name: "89th Legislature, Regular Session", session_type: "regular", start_date: "2025-01-14", end_date: "2025-06-02" });
    const at = (id: string) => events.find((e) => e.id === `89R-${id}`)!;
    expect(at("start")).toMatchObject({ date: "2025-01-14", certainty: "official", title: "The 89th Legislature’s regular session begins" });
    expect(at("filing")).toMatchObject({ date: "2025-03-14", certainty: "law" }); // day 60
    expect(at("end")).toMatchObject({ date: "2025-06-02", certainty: "official" });
    expect(at("veto")).toMatchObject({ date: "2025-06-22", certainty: "law" });
    expect(at("91")).toMatchObject({ date: "2025-09-01", certainty: "law" });
  });

  it("mark dates counted from a session's end as expected until the end is recorded", () => {
    const events = sessionEvents({ id: "90R", name: "90th Legislature, Regular Session", session_type: "regular", start_date: "2027-01-12", end_date: null });
    const at = (id: string) => events.find((e) => e.id === `90R-${id}`)!;
    expect(at("filing").date).toBe("2027-03-12");
    expect(at("end")).toMatchObject({ date: "2027-05-31", certainty: "law", title: "Day 140: the regular session must end" });
    expect(at("veto")).toMatchObject({ date: "2027-06-20", certainty: "expected" });
    expect(at("91")).toMatchObject({ date: "2027-08-30", certainty: "expected" });
  });

  it("give special sessions no regular-session deadlines, and sessions without a start no dates", () => {
    expect(sessionEvents({ id: "891", name: "89th Legislature, 1st Called Session", session_type: "special", start_date: "2025-07-21", end_date: "2025-08-15" }).map((e) => e.id)).toEqual(["891-start", "891-end"]);
    expect(sessionEvents({ id: "x", name: "x", session_type: "regular", start_date: null, end_date: null })).toEqual([]);
  });
});

describe("dates from bills", () => {
  it("group hearings by committee and day, naming the committee when the record does", () => {
    const events = hearingEvents([
      { date: "2025-04-29", chamber: "house", committee: "Public Education", meeting: "public hearing", bill: bill("SB 2", "89R") },
      { date: "2025-04-29", chamber: "house", committee: "Public Education", meeting: "public hearing", bill: bill("HB 4", "89R") },
      { date: "2025-04-29", chamber: "senate", committee: null, meeting: "formal meeting", bill: bill("HB 6", "89R") },
    ]);
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({ title: "Public hearing: House Public Education Committee", certainty: "official" });
    expect(events[0].bills.map((b) => b.identifier)).toEqual(["HB 4", "SB 2"]);
    expect(events[1].title).toBe("Formal meeting in a Senate committee");
  });

  it("count each law once per day it takes effect", () => {
    const [e] = lawEvents([
      { date: "2025-09-01", bill: bill("HB 2", "89R") },
      { date: "2025-09-01", bill: bill("HB 2", "89R") },
      { date: "2025-09-01", bill: bill("HB 10", "89R") },
    ]);
    expect(e.title).toBe("2 new laws take effect");
    expect(e.bills.map((b) => b.identifier)).toEqual(["HB 2", "HB 10"]);
  });

  it("keep proposals' dates conditional, drop dates already past, and treat a passed amendment's election as set", () => {
    const events = proposalEvents(
      [
        { date: "2027-09-01", kind: "effective", awaitingVoters: false, bill: bill("HB 1") },
        { date: "2027-09-01", kind: "effective", awaitingVoters: false, bill: bill("SB 9") },
        { date: "2027-11-02", kind: "election", awaitingVoters: false, bill: bill("HJR 3") },
        { date: "2026-11-03", kind: "election", awaitingVoters: true, bill: bill("SJR 1") },
        { date: "2027-11-02", kind: "election", awaitingVoters: true, bill: bill("SJR 5") },
        // Its text says January 1, 2027, but its session meets on January 12: the date can't apply.
        { date: "2027-01-01", kind: "effective", awaitingVoters: false, notBefore: "2027-01-12", bill: bill("HB 819") },
      ],
      "2026-12-07",
    );
    expect(events.map((e) => [e.date, e.certainty, e.title])).toEqual([
      ["2027-09-01", "conditional", "2 bills would take effect"],
      ["2027-11-02", "conditional", "Voters would decide on 1 proposed amendment"],
      ["2027-11-02", "official", "Voters decide on 1 constitutional amendment"],
    ]);
  });
});

describe("the calendar", () => {
  const events = sortEvents([
    ...sessionEvents({ id: "90R", name: "90th Legislature, Regular Session", session_type: "regular", start_date: "2027-01-12", end_date: null }),
    ...proposalEvents([{ date: "2027-09-01", kind: "effective", awaitingVoters: false, bill: bill("HB 1") }, { date: "2027-09-01", kind: "effective", awaitingVoters: false, bill: bill("HB 7") }], "2026-12-07"),
  ]);

  it("sorts by date, then the more certain first", () => {
    expect(events.map((e) => e.date)).toEqual([...events.map((e) => e.date)].sort());
    expect(byMonth(events).map((m) => m.month)).toEqual(["2027-01", "2027-03", "2027-05", "2027-06", "2027-08", "2027-09"]);
  });

  it("narrows to a reader's bills and keeps the dates that apply to everyone", () => {
    const mine = forBills(events, new Set(["90R-HB 7"]));
    expect(mine).toHaveLength(events.length);
    const sept = mine.find((e) => e.date === "2027-09-01")!;
    expect(sept.title).toBe("1 bill would take effect");
    expect(sept.bills.map((b) => b.identifier)).toEqual(["HB 7"]);
    expect(forBills(events, new Set())).toHaveLength(events.length - 1);
  });
});

describe("calendar dates", () => {
  it("parse, add and page through dates", () => {
    expect(isoFromLong("September 1, 2027")).toBe("2027-09-01");
    expect(isoFromLong("Sept 1, 2027")).toBeNull();
    expect(addDays("2027-01-12", 139)).toBe("2027-05-31");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(shiftMonth("2027-12", 1)).toBe("2028-01");
  });

  it("lays a month out in Sunday-first weeks", () => {
    const weeks = monthWeeks("2027-01");
    expect(weeks[0].slice(0, 6)).toEqual([null, null, null, null, null, "2027-01-01"]); // January 1, 2027 is a Friday
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });
});

describe("rules deadlines", () => {
  it("count the last session's rules days from a new session's start, as tentative", () => {
    const events = rulesDeadlineEvents({ id: "90R", name: "90th Legislature, Regular Session", session_type: "regular", start_date: "2027-01-12", end_date: null });
    const at = (id: string) => events.find((e) => e.id === `90R-rules-${id}`)!;
    // 2025 check: day 1 was January 14, so day 122 was May 15 and day 139 June 1, as the 2025 deadline calendar dates them.
    const in2025 = rulesDeadlineEvents({ id: "x", name: "x", session_type: "regular", start_date: "2025-01-14", end_date: null });
    expect(in2025.find((e) => e.id === "x-rules-house-second")!.date).toBe("2025-05-15");
    expect(in2025.find((e) => e.id === "x-rules-house-committees")!.date).toBe("2025-05-12");
    expect(in2025.find((e) => e.id === "x-rules-conference")!.date).toBe("2025-06-01");
    expect(at("house-second")).toMatchObject({ date: "2027-05-13", certainty: "tentative", kind: "deadline" });
    expect(at("conference").date).toBe("2027-05-30");
    expect(at("house-second").sourceUrl).toMatch(/^https:\/\/www\.lrl\.texas\.gov\//);
  });

  it("stop once a session has recorded its end, and never apply to special sessions", () => {
    expect(rulesDeadlineEvents({ id: "89R", name: "x", session_type: "regular", start_date: "2025-01-14", end_date: "2025-06-02" })).toEqual([]);
    expect(rulesDeadlineEvents({ id: "892", name: "x", session_type: "special", start_date: "2025-08-15", end_date: null })).toEqual([]);
  });
});

describe("posted notices", () => {
  const row = (over: Partial<NoticeRow>): NoticeRow => ({
    id: "tlo-89R-C4502026091510001",
    source_id: "tlo_committee_notices",
    kind: "hearing",
    session_id: "89R",
    chamber: "house",
    body: "House Committee on State Affairs",
    meeting: "Public hearing",
    starts_on: "2026-09-15",
    starts_at: "10:00:00",
    time_note: null,
    status: "scheduled",
    status_note: null,
    location: "JHR 140",
    chair: "Rep. Ken King",
    agenda: ["The committee will hear testimony on HB 4."],
    bills: [{ session_id: "89R", identifier: "HB 4" }],
    participation: [{ text: "Register as a witness", url: "https://example.test/hwrs" }],
    documents: [],
    source_url: "https://capitol.texas.gov/tlodocs/89R/schedules/html/C4502026091510001.HTM",
    ...over,
  });
  const resolve = (session: string, identifier: string) => bill(identifier, session);

  it("become dated, sourced events with their time, place, status and bills", () => {
    const [e] = noticeEvents([row({})], resolve);
    expect(e).toMatchObject({
      date: "2026-09-15",
      kind: "hearing",
      certainty: "official",
      title: "Public hearing: House Committee on State Affairs",
      time: "10:00 a.m.",
      location: "JHR 140",
      sourceUrl: "https://capitol.texas.gov/tlodocs/89R/schedules/html/C4502026091510001.HTM",
    });
    expect(e.bills.map((b) => b.key)).toEqual(["89R-HB 4"]);
    expect(shortTitle(e)).toBe("House State Affairs");
  });

  it("keep cancellations, and make conditional and tentative Sunset dates say so", () => {
    expect(noticeEvents([row({ status: "cancelled" })], resolve)[0]).toMatchObject({ status: "cancelled", certainty: "official" });
    const sunset = noticeEvents(
      [row({ id: "sunset-2026-12-16", source_id: "tx_sunset", kind: "sunset", body: "Sunset Advisory Commission", meeting: "Continued meeting, only if needed", status: "conditional", bills: [] })],
      resolve,
    )[0];
    expect(sunset).toMatchObject({ certainty: "conditional", title: "Sunset Commission: continued meeting, only if needed" });
    expect(shortTitle(sunset)).toBe("Continued meeting, only if needed");
    expect(tierOf(sunset.certainty)).toBe("conditional");
    expect(noticeEvents([row({ status: "tentative", kind: "sunset" })], resolve)[0].certainty).toBe("tentative");
    expect(noticeEvents([row({ kind: "effective" })], resolve)).toEqual([]);
  });

  it("replace a meeting known only from bill histories by its posted notice", () => {
    const notices = noticeEvents([row({ starts_on: "2025-04-29" })], resolve);
    const histories = hearingEvents([
      { date: "2025-04-29", chamber: "house", committee: "State Affairs", meeting: "public hearing", bill: bill("HB 4", "89R") },
      { date: "2025-04-29", chamber: "senate", committee: null, meeting: "public hearing", bill: bill("HB 4", "89R") },
      { date: "2025-04-30", chamber: "house", committee: "State Affairs", meeting: "public hearing", bill: bill("HB 4", "89R") },
    ]);
    expect(withoutNoticedHearings(histories, notices).map((h) => `${h.date} ${h.id.split("-")[4]}`)).toEqual(["2025-04-29 senate", "2025-04-30 house"]);
  });

  it("read times in Texas words", () => {
    expect([clockTime("09:00:00"), clockTime("12:30:00"), clockTime("00:05:00"), clockTime("17:00:00")]).toEqual(["9:00 a.m.", "12:30 p.m.", "12:05 a.m.", "5:00 p.m."]);
  });
});

describe("laws from reports", () => {
  it("count a law reported and synced once, and link the report", () => {
    const [e] = lawEvents([
      { date: "2027-01-01", bill: bill("SB 2774", "89R"), sourceUrl: "ftp://ftp.legis.state.tx.us/bills/89R/reports/signedbygov.htm" },
      { date: "2027-01-01", bill: bill("SB 2774", "89R") },
    ]);
    expect(e.bills).toHaveLength(1);
    expect(e.sourceUrl).toMatch(/signedbygov/);
  });

  it("send at most so many bills, keeping the total", () => {
    const many = lawEvents(Array.from({ length: 70 }, (_, i) => ({ date: "2025-09-01", bill: bill(`HB ${i + 1}`, "89R") })));
    const [capped] = capBills(many, 60);
    expect(capped.bills).toHaveLength(60);
    expect(capped.billsTotal).toBe(70);
    expect(capped.title).toBe("70 new laws take effect");
  });
});
