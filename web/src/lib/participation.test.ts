import { describe, expect, it } from "vitest";
import { helpEntry } from "@/lib/help/registry";
import { OFFICIAL, participationGuidance, texasToday, type ParticipationInput } from "@/lib/participation";
import { STATUS_LABELS } from "@/lib/status";

const base: ParticipationInput = {
  status: "in_committee",
  billType: "HB",
  chamber: "house",
  sessionName: "89th Legislature, Regular Session",
  sessionStart: "2025-01-14",
  sessionEnd: "2025-06-02",
  today: "2025-03-01",
  actions: [],
  committees: [],
  sponsors: [{ display_name: "Buckley", role: "author", chamber: "house" }],
  officialUrl: "https://capitol.texas.gov/BillLookup/History.aspx?LegSess=89R&Bill=HB2",
};
const g = (over: Partial<ParticipationInput>) => participationGuidance({ ...base, ...over });
const keys = (items: { key: string }[]) => items.map((i) => i.key);
const text = (p: ReturnType<typeof g>) =>
  [p.lede, p.laterNote ?? "", ...[...p.now, ...p.later].flatMap((i) => [i.title, i.body])].join(" ");

describe("participation guidance", () => {
  it("covers every status with official links and known help entries", () => {
    for (const status of Object.keys(STATUS_LABELS)) {
      for (const billType of ["HB", "SB", "HJR", "SJR", "HR", "SCR"]) {
        const p = g({ status, billType });
        expect(p.lede.length, `${status} ${billType}`).toBeGreaterThan(20);
        expect(p.now.length, `${status} ${billType}`).toBeGreaterThan(0);
        for (const item of [...p.now, ...p.later]) {
          for (const l of item.links) expect(l.href, item.key).toMatch(/^https:\/\/[a-z.]*(texas\.gov|votetexas\.gov)\//);
          if (item.helpId) expect(() => helpEntry(item.helpId!)).not.toThrow();
        }
        if (p.later.length === 0 && !["unknown"].includes(status)) expect(p.laterNote ?? "ok").toBeTruthy();
      }
    }
  });

  it("never claims a hearing the history doesn't list", () => {
    const p = g({ committees: [{ chamber: "house", name: "Public Education", status: "In committee" }] });
    expect(text(p)).not.toMatch(/hearing on [A-Z][a-z]+ \d/);
    expect(keys(p.now)).toContain("committee");
    expect(keys(p.now)).not.toContain("hearing");
    expect(keys(p.later)).toContain("hearing");
    expect(p.later.find((i) => i.key === "hearing")!.body).toMatch(/nothing in this record lists an upcoming hearing/);
  });

  it("lists an upcoming hearing only from the official history, in the right chamber", () => {
    const actions = [
      { actor: "house", action_date: "2025-02-25", description: "Referred to Public Education" },
      { actor: "house", action_date: "2025-03-04", description: "Scheduled for public hearing on . . ." },
    ];
    const committees = [{ chamber: "house", name: "Public Education", status: "In committee" }];
    const p = g({ actions, committees });
    expect(keys(p.now)).toContain("hearing");
    expect(p.now.find((i) => i.key === "hearing")!.body).toContain("March 4, 2025");
    expect(p.now.find((i) => i.key === "hearing")!.links).toContainEqual(OFFICIAL.houseWitness);
    // After the date, it's history, not an opportunity.
    const after = g({ actions, committees, today: "2025-03-10" });
    expect(keys(after.now)).not.toContain("hearing");
    expect(after.lede).toContain("March 4, 2025");
    // A House hearing is not offered once the bill is in the Senate.
    const senate = g({ actions, committees, status: "in_committee_second_chamber" });
    expect(keys(senate.now)).not.toContain("hearing");
    expect(senate.later.find((i) => i.key === "hearing")!.links).toContainEqual(OFFICIAL.senateMeetings);
  });

  it("prefiled bills: no committee or hearing until the session convenes", () => {
    const p = g({
      status: "filed",
      sessionName: "90th Legislature, Regular Session",
      sessionStart: "2027-01-12",
      sessionEnd: null,
      today: "2026-12-04",
    });
    expect(p.lede).toContain("January 12, 2027");
    expect(keys(p.now)).toEqual(["representatives", "contact-author", "follow"]);
    expect(keys(p.later)).toEqual(["hearing", "second-chamber", "governor", "rulemaking"]);
  });

  it("missing sponsors and committees leave out the steps that need them", () => {
    const p = g({ sponsors: [], committees: [] });
    expect(keys(p.now)).toEqual(["representatives", "follow"]);
    expect(p.lede).toMatch(/doesn't show a committee referral/);
  });

  it("second chamber uses the sponsor there, and the Senate's resources", () => {
    const p = g({
      status: "in_committee_second_chamber",
      sponsors: [
        { display_name: "Buckley", role: "author", chamber: "house" },
        { display_name: "Creighton", role: "sponsor", chamber: "senate" },
      ],
      committees: [
        { chamber: "house", name: "Public Education", status: "Out of committee" },
        { chamber: "senate", name: "Education K-16", status: "In committee" },
      ],
    });
    expect(keys(p.now)).toContain("contact-sponsor");
    expect(p.now.find((i) => i.key === "committee")!.title).toContain("Education K-16");
    expect(keys(p.later)).not.toContain("second-chamber");
  });

  it("sent to the Governor: contact the Governor now; rules only if it becomes law", () => {
    const p = g({ status: "sent_to_governor" });
    expect(keys(p.now)).toEqual(["governor", "follow"]);
    expect(keys(p.later)).toEqual(["rulemaking"]);
    expect(p.later[0].title).toMatch(/if it becomes law/);
  });

  it("enacted: rulemaking is open now, nothing later", () => {
    const p = g({ status: "signed", today: "2025-07-01" });
    expect(keys(p.now)).toEqual(["rulemaking", "representatives"]);
    expect(p.later).toEqual([]);
    expect(p.laterNote).toMatch(/complete/);
  });

  it("vetoed and dead bills: nothing more can happen to this bill", () => {
    for (const status of ["vetoed", "not_passed_session_ended"]) {
      const p = g({ status, today: "2025-07-01" });
      expect(keys(p.now)).toEqual(["representatives"]);
      expect(p.later).toEqual([]);
      expect(p.laterNote).toMatch(/Nothing more can happen to this bill/);
    }
  });

  it("joint resolutions skip the Governor and go to voters", () => {
    const moving = g({ billType: "HJR", status: "in_committee" });
    expect(keys(moving.later)).toContain("vote-later");
    expect(keys(moving.later)).not.toContain("governor");
    expect(keys(moving.later)).not.toContain("rulemaking");
    const passed = g({ billType: "HJR", status: "passed_both_chambers" });
    expect(text(passed)).not.toMatch(/Governor can sign/);
    const voters = g({ billType: "SJR", status: "filed_with_secretary_of_state" });
    expect(voters.now[0].links).toContainEqual(OFFICIAL.voteTexas);
  });

  it("simple resolutions don't claim to change law", () => {
    const p = g({ billType: "HR", status: "adopted" });
    expect(p.lede).toMatch(/don't change state law/);
    expect(p.laterNote).toMatch(/Nothing more/);
    expect(keys(g({ billType: "SCR", status: "filed" }).now)).toContain("follow");
  });

  it("a session that has ended doesn't offer hearings", () => {
    const p = g({ status: "in_committee", today: "2025-08-01" });
    expect(keys(p.now)).toEqual(["representatives", "follow"]);
    expect(p.lede).toContain("June 2, 2025");
  });

  it("stays neutral and never invents deadlines", () => {
    for (const status of Object.keys(STATUS_LABELS)) {
      const t = text(g({ status }));
      expect(t, status).not.toMatch(/\b(support|oppose|urge|deadline|must act|before it's too late|stop this|pass this)\b/i);
    }
  });

  it("phrases session names naturally", () => {
    expect(g({ status: "vetoed", today: "2025-07-01" }).lede).not.toMatch(/Legislature, Regular/);
    expect(g({ status: "not_passed_session_ended" }).lede).toContain("89th Legislature's regular session ended");
  });

  it("computes today in Texas time", () => {
    expect(texasToday(new Date("2026-12-05T03:00:00Z"))).toBe("2026-12-04");
    expect(texasToday(new Date("2026-12-05T07:00:00Z"))).toBe("2026-12-05");
  });
});
