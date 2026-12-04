// "How can you get involved?" guidance, derived only from the verified record:
// status, chamber, the session's official dates, committee referrals and the
// hearings the official history lists. Pure and deterministic: no generation,
// no predictions, and nothing about this bill that the record doesn't say.
//
// Every link is an official government resource, checked on PARTICIPATION_REVIEWED.
// Rules (see docs/help-mode.md, "Get involved"):
// - Never invent a hearing, deadline, eligibility rule or opportunity. A hearing
//   is mentioned only when the official history lists one, with its date.
// - Separate what someone can do now from what becomes possible only if the
//   bill advances, and say plainly when nothing more can happen to this bill.
// - Neutral: every action works the same whether you support or oppose it.
import { billStepIndex } from "@/lib/status";
import { isJointResolution, isSimpleOrConcurrentResolution, legalStanding } from "@/lib/help/status-guidance";

export const PARTICIPATION_REVIEWED = "2026-12-04";

/** Official resources. Each was opened and read on PARTICIPATION_REVIEWED. */
export const OFFICIAL = {
  whoRepresentsMe: { label: "Who Represents Me (Texas Legislative Council)", href: "https://wrm.capitol.texas.gov/" },
  houseMembers: { label: "House member directory", href: "https://house.texas.gov/members" },
  senateMembers: { label: "Senate member directory", href: "https://senate.texas.gov/members.php" },
  houseCommittees: { label: "House committees", href: "https://house.texas.gov/committees" },
  senateCommittees: { label: "Senate committees", href: "https://senate.texas.gov/committees.php" },
  houseMeetings: {
    label: "Upcoming House committee meetings",
    href: "https://capitol.texas.gov/Committees/MeetingsUpcoming.aspx?Chamber=H",
  },
  senateMeetings: {
    label: "Upcoming Senate committee meetings",
    href: "https://capitol.texas.gov/Committees/MeetingsUpcoming.aspx?Chamber=S",
  },
  houseWitness: { label: "House witness registration", href: "https://house.texas.gov/committees/witness-registration" },
  houseComments: { label: "House public comment form", href: "https://comments.house.texas.gov/" },
  billAlerts: { label: "Bill alerts on Texas Legislature Online", href: "https://capitol.texas.gov/MnuMyTLO.aspx" },
  governorContact: { label: "Contact the Office of the Governor", href: "https://gov.texas.gov/contact" },
  texasRegister: {
    label: "Texas Register (Secretary of State)",
    href: "https://www.sos.texas.gov/texas-register/html/current-issues",
  },
  rulemaking: {
    label: "The Texas rulemaking process",
    href: "https://www.sos.texas.gov/rules-and-meetings/texas-rulemaking-process",
  },
  voteTexas: { label: "VoteTexas.gov (Secretary of State)", href: "https://www.votetexas.gov/" },
} as const;

export type OfficialLink = { label: string; href: string };

export type ParticipationItem = {
  key: string;
  title: string;
  body: string;
  links: OfficialLink[];
  /** Help Mode entry that explains this kind of participation. */
  helpId?: string;
};

export type Participation = {
  /** One sentence on what participation means for this bill right now. */
  lede: string;
  now: ParticipationItem[];
  /** Possible only if the bill advances; empty when nothing more can happen to it. */
  later: ParticipationItem[];
  /** Said when `later` is empty, so the absence is explained. */
  laterNote: string | null;
};

type ActionLike = { description: string; action_date: string | null; actor: string };
type CommitteeLike = { chamber: string; name: string; status: string | null };
type PersonLike = { display_name: string; role: string; chamber: string };

export type ParticipationInput = {
  status: string;
  billType: string;
  /** Chamber of origin: "house" or "senate". */
  chamber: string;
  sessionName: string;
  sessionStart: string | null;
  sessionEnd: string | null;
  /** Today in Texas (America/Chicago), YYYY-MM-DD. */
  today: string;
  actions: ActionLike[];
  committees: CommitteeLike[];
  sponsors: PersonLike[];
  officialUrl: string;
};

const CHAMBER = { house: "House", senate: "Senate" } as const;
type Chamber = keyof typeof CHAMBER;

function other(c: Chamber): Chamber {
  return c === "house" ? "senate" : "house";
}

function asChamber(value: string): Chamber {
  return value === "senate" ? "senate" : "house";
}

/** YYYY-MM-DD for a date in Texas (Central time). */
export function texasToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(now);
}

function formatDay(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
}

/** "90th Legislature, Regular Session" -> "90th Legislature's regular session". */
export function sessionPhrase(name: string): string {
  const m = /^(.*?Legislature), (.+)$/.exec(name);
  return m ? `${m[1]}'s ${m[2].toLowerCase()}` : name;
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** A hearing the official history lists for this chamber: "Scheduled for public hearing on . . ." dated the hearing day. */
export function listedHearings(actions: ActionLike[], chamber: Chamber): string[] {
  return actions
    .filter((a) => a.actor === chamber && /^scheduled for public hearing/i.test(a.description.trim()) && a.action_date)
    .map((a) => a.action_date!)
    .sort();
}

function findRepresentatives(context: string): ParticipationItem {
  return {
    key: "representatives",
    title: "Find who represents you",
    body: `Each Texan is represented by one state representative and one state senator. Enter your address to find yours and their Capitol office contact details. ${context}`,
    links: [OFFICIAL.whoRepresentsMe],
    helpId: "involve.representatives",
  };
}

function contactAuthors(sponsors: PersonLike[], chamber: Chamber, role: "author" | "sponsor"): ParticipationItem | null {
  const people = sponsors.filter((s) => s.role === role);
  if (people.length === 0) return null;
  const names = joinNames(people.slice(0, 3).map((p) => p.display_name)) + (people.length > 3 ? ` and ${people.length - 3} others` : "");
  const directory = chamber === "house" ? OFFICIAL.houseMembers : OFFICIAL.senateMembers;
  const noun = role === "author" ? (people.length === 1 ? "author" : "authors") : people.length === 1 ? "sponsor" : "sponsors";
  return {
    key: `contact-${role}`,
    title: `Contact the ${noun}`,
    body: `The official record lists ${names} as the bill's ${noun} in the ${CHAMBER[chamber]}. Their offices' contact details are in the official member directory.`,
    links: [directory],
    helpId: "involve.contacting",
  };
}

function followItem(officialUrl: string): ParticipationItem {
  return {
    key: "follow",
    title: "Follow what happens next",
    body: "The official bill page shows every action as it is recorded. Texas Legislature Online can email you when this bill is posted for a committee hearing or a floor calendar (requires signing up for an account).",
    links: [{ label: "Official bill page", href: officialUrl }, OFFICIAL.billAlerts],
    helpId: "involve.following",
  };
}

function hearingItem(chamber: Chamber, committee: CommitteeLike | null, upcoming: string | null): ParticipationItem {
  const where = committee ? `the ${CHAMBER[chamber]} ${committee.name} committee` : `a ${CHAMBER[chamber]} committee`;
  const lead = upcoming
    ? `The official history lists a public hearing on this bill in ${where} on ${formatDay(upcoming)}. Hearing schedules can change, so check the official notice for the time and place.`
    : `Committees hear testimony at public hearings. A hearing is announced in an official notice before it happens; nothing in this record lists an upcoming hearing for this bill.`;
  const how =
    chamber === "house"
      ? " To testify at a House hearing, register as a witness at the kiosks in the Capitol Extension when you arrive. For bills on a House hearing notice you can also send a written comment online."
      : " To testify at a Senate hearing, check the hearing notice and ask the committee clerk how to register.";
  return {
    key: "hearing",
    title: upcoming ? "Attend or testify at the listed hearing" : "Testify at a committee hearing",
    body: lead + how,
    links:
      chamber === "house"
        ? [OFFICIAL.houseMeetings, OFFICIAL.houseWitness, OFFICIAL.houseComments]
        : [OFFICIAL.senateMeetings, OFFICIAL.senateCommittees],
    helpId: "involve.hearings",
  };
}

function committeeItem(chamber: Chamber, committee: CommitteeLike): ParticipationItem {
  return {
    key: "committee",
    title: `Contact the ${committee.name} committee`,
    body: `The bill was referred to the ${CHAMBER[chamber]} ${committee.name} committee, which decides whether to hold a hearing and whether to send it to the full ${CHAMBER[chamber]}. The committee's official page lists its members and its clerk.`,
    links: [chamber === "house" ? OFFICIAL.houseCommittees : OFFICIAL.senateCommittees],
    helpId: "involve.committees",
  };
}

function rulemakingItem(now: boolean): ParticipationItem {
  return {
    key: "rulemaking",
    title: now ? "Comment on agency rules that carry out the law" : "Comment on agency rules, if it becomes law",
    body: `Some laws direct a state agency to adopt rules that fill in details. Agencies publish proposed rules in the Texas Register, where each proposal explains how to comment before it is adopted.${now ? " Whether this law calls for rules depends on its text; we don't track agency rulemaking." : ""}`,
    links: [OFFICIAL.texasRegister, OFFICIAL.rulemaking],
    helpId: "involve.rulemaking",
  };
}

export function participationGuidance(input: ParticipationInput): Participation {
  const origin = asChamber(input.chamber);
  const standing = legalStanding(input.status, input.billType);
  const step = billStepIndex(input.status);
  const follow = followItem(input.officialUrl);
  const authors = contactAuthors(input.sponsors, origin, "author");
  const sponsors = contactAuthors(input.sponsors, other(origin), "sponsor");
  const compact = <T>(xs: (T | null)[]) => xs.filter((x): x is T => x !== null);
  const jr = isJointResolution(input.billType);

  // Resolutions that only express a chamber's views.
  if (isSimpleOrConcurrentResolution(input.billType)) {
    const done = standing === "resolution_adopted" || standing === "not_enacted";
    return {
      lede: done
        ? "This resolution has finished in the Legislature. Resolutions express a view; they don't change state law."
        : "Resolutions express a view of the Legislature or one chamber; they don't change state law. You can share your view with the people who represent you.",
      now: done ? [findRepresentatives("They vote on resolutions like this one.")] : compact([findRepresentatives("They vote on resolutions like this one."), authors, follow]),
      later: [],
      laterNote: done ? "Nothing more will happen to this resolution." : null,
    };
  }

  switch (standing) {
    case "not_enacted":
      return {
        lede:
          input.status === "vetoed"
            ? "The Governor vetoed this bill, so it did not become law and there is nothing left to act on for it."
            : `The ${sessionPhrase(input.sessionName)} ended before this ${jr ? "measure" : "bill"} finished, so it did not become law and there is nothing left to act on for it.`,
        now: [
          findRepresentatives(
            "A similar bill can be filed in a later session; your legislators are the people to tell what you think about the issue.",
          ),
        ],
        later: [],
        laterNote: "Nothing more can happen to this bill. A new bill on the same subject would start the process again.",
      };

    case "enacted":
      return {
        lede: "This bill became law. Participation now happens mostly through the agencies that carry it out and the legislators who could change it.",
        now: [
          rulemakingItem(true),
          findRepresentatives("Changing this law would take a new bill passed by the Legislature."),
        ],
        later: [],
        laterNote: "The legislative process for this bill is complete.",
      };

    case "awaiting_voters":
      return {
        lede: "This proposed constitutional amendment passed the Legislature. It takes effect only if Texas voters approve it at an election.",
        now: [
          {
            key: "vote",
            title: "Check your voter registration and the ballot",
            body: "The Secretary of State's official voter site has registration status, deadlines for each election and what's on the ballot. Amendments appear on the ballot with the wording the Legislature set.",
            links: [OFFICIAL.voteTexas],
            helpId: "involve.voting",
          },
          follow,
        ],
        later: [],
        laterNote: "Voters decide what happens next.",
      };

    case "passed_legislature": {
      if (jr) {
        return {
          lede: "Both chambers have acted on this proposed constitutional amendment. Amendments don't go to the Governor: if adopted by a two-thirds vote of each chamber, they go to Texas voters.",
          now: compact([findRepresentatives("Tell them what you think."), follow]),
          later: [voteLater()],
          laterNote: null,
        };
      }
      if (input.status === "amendments_pending") {
        return {
          lede: "The House and Senate passed different versions. Both must agree on the same text before it can go to the Governor.",
          now: compact([findRepresentatives("They vote on whether to accept the other chamber's version."), authors, sponsors, follow]),
          later: [governorItem(false), rulemakingItem(false)],
          laterNote: null,
        };
      }
      return {
        lede: "The Legislature passed this bill. The Governor can sign it, veto it, or let it become law without a signature.",
        now: [governorItem(true), follow],
        later: [rulemakingItem(false)],
        laterNote: null,
      };
    }

    case "unknown":
      return {
        lede: "We couldn't determine this bill's status from the official history, so we can't say which steps are open. The official bill page is the authority.",
        now: [findRepresentatives("Tell them what you think."), follow],
        later: [],
        laterNote: null,
      };

    default:
      break;
  }

  // Proposed and still moving: step 1 (chamber of origin) or step 2 (second chamber).
  const current = step === 2 ? other(origin) : origin;
  const sessionNotStarted = Boolean(input.sessionStart && input.today < input.sessionStart);
  const sessionEnded = Boolean(input.sessionEnd && input.today > input.sessionEnd);

  if (sessionEnded) {
    return {
      lede: `The ${sessionPhrase(input.sessionName)} ended on ${formatDay(input.sessionEnd!)}. The record we hold doesn't show this bill finishing; check the official bill page for its final status.`,
      now: [findRepresentatives("Tell them what you think."), follow],
      later: [],
      laterNote: null,
    };
  }

  const committee =
    input.committees.find((c) => c.chamber === current && !/out of committee/i.test(c.status ?? "")) ??
    input.committees.find((c) => c.chamber === current) ??
    null;
  const hearings = listedHearings(input.actions, current);
  const upcoming = hearings.find((d) => d >= input.today) ?? null;
  const past = [...hearings].reverse().find((d) => d < input.today) ?? null;

  const now: ParticipationItem[] = compact([
    findRepresentatives("Both vote on this bill if it reaches the floor of their chamber."),
    current === origin ? authors : sponsors ?? authors,
  ]);
  const later: ParticipationItem[] = [];

  if (sessionNotStarted) {
    // Prefiled: no committee can hear it until the session convenes and it is referred.
  } else if (committee) {
    now.push(committeeItem(current, committee));
  }
  if (upcoming) now.push(hearingItem(current, committee, upcoming));
  now.push(follow);

  if (!upcoming) later.push(hearingItem(current, committee, null));
  if (step === 1) {
    later.push({
      key: "second-chamber",
      title: `Weigh in when it reaches the ${CHAMBER[other(origin)]}`,
      body: `If the ${CHAMBER[origin]} passes it, the bill goes to a ${CHAMBER[other(origin)]} committee, with another chance for public hearings and testimony.`,
      links: [other(origin) === "house" ? OFFICIAL.houseMeetings : OFFICIAL.senateMeetings],
      helpId: "involve.hearings",
    });
  }
  later.push(jr ? voteLater() : governorItem(false));
  if (!jr) later.push(rulemakingItem(false));

  let lede: string;
  if (sessionNotStarted) {
    lede = `This bill was filed before the ${sessionPhrase(input.sessionName)} convenes on ${formatDay(input.sessionStart!)}. Committees can hear it only after the session starts and it is referred to one, so for now you can reach out to legislators and follow it.`;
  } else if (upcoming) {
    lede = "The official history lists an upcoming public hearing, the main point where the public can speak on a bill.";
  } else if (committee) {
    lede = `The bill is in the ${CHAMBER[current]} ${committee.name} committee.${past ? ` The official history lists a public hearing on ${formatDay(past)}.` : ""} Committees decide which bills move forward.`;
  } else {
    lede = `The bill is in the ${CHAMBER[current]}, and the record doesn't show a committee referral yet.`;
  }

  return { lede, now, later, laterNote: null };

  function voteLater(): ParticipationItem {
    return {
      key: "vote-later",
      title: "Vote on it, if the Legislature adopts it",
      body: "A proposed constitutional amendment needs a two-thirds vote of each chamber and then approval by Texas voters at an election.",
      links: [OFFICIAL.voteTexas],
      helpId: "involve.voting",
    };
  }

  function governorItem(nowAvailable: boolean): ParticipationItem {
    return {
      key: "governor",
      title: nowAvailable ? "Share your view with the Governor" : "Share your view with the Governor, if it passes",
      body: nowAvailable
        ? "The Governor's office accepts opinions on legislation through its official contact form and opinion line. Information you submit may be subject to public disclosure, as the office notes."
        : "If both chambers pass the same text, the bill goes to the Governor, who can sign it, veto it, or let it become law without a signature. The Governor's office accepts opinions through its official contact page.",
      links: [OFFICIAL.governorContact],
      helpId: "involve.governor",
    };
  }
}
