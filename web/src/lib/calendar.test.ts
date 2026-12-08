import { describe, expect, it } from "vitest";
import {
  addDays,
  byMonth,
  calendarBill,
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
