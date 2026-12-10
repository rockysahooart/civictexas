// Chamber seats, vote classification and passage thresholds. Pure functions.
// Every rule here is taken from a cited official source; where the record
// doesn't say enough to apply a rule, the functions return null rather than
// guess. See docs/design-system.md#legislative-figures.

export type Chamber = "house" | "senate";

/** Seats per chamber: Texas Constitution, Article III, Sections 2 and 3. */
export const CHAMBER_SEATS: Record<Chamber, number> = { house: 150, senate: 31 };
export const CHAMBER_NAMES: Record<Chamber, string> = { house: "House of Representatives", senate: "Senate" };

export const TX_CONSTITUTION_ART3 = {
  label: "Texas Constitution, Article III",
  url: "https://statutes.capitol.texas.gov/Docs/CN/htm/CN.3.htm",
};
export const TLC_PROCESS_GUIDE = {
  label: "Texas Legislative Council, The Legislative Process in Texas",
  url: "https://tlc.texas.gov/docs/legref/legislativeprocess.pdf",
};
export const HOUSE_JOURNAL = { label: "Journal of the House of Representatives", url: "https://journals.house.texas.gov/" };
export const OPEN_STATES = { label: "Open States (supplementary)", url: "https://openstates.org/" };

export function legislatureNumber(sessionId: string): number | null {
  const m = /^(\d{2,3})/.exec(sessionId);
  return m ? Number(m[1]) : null;
}

// ---------------------------------------------------------------------------
// What a record vote was about
// ---------------------------------------------------------------------------

export type VoteKind =
  | "final_passage" // third reading in the chamber, or adoption of a resolution
  | "second_reading" // passed to engrossment or to third reading
  | "amendment"
  | "concurrence" // agreeing to the other chamber's amendments
  | "conference_report"
  | "rule_suspension"
  | "procedural" // other motions
  | "unknown";

export const VOTE_KIND_LABELS: Record<VoteKind, string> = {
  final_passage: "Final passage",
  second_reading: "Second reading",
  amendment: "Amendment",
  concurrence: "Concurring in the other chamber's amendments",
  conference_report: "Conference committee report",
  rule_suspension: "Suspending a rule",
  procedural: "Procedural motion",
  unknown: "Vote",
};

/** Classifies a vote from the official action wording (e.g. "Passed to engrossment as amended"). */
export function classifyVote(motion: string | null): VoteKind {
  const m = (motion ?? "").toLowerCase().trim();
  if (!m) return "unknown";
  // "Amendment tabled": the question was a motion to table, not adoption of the amendment.
  if (m.includes("tabled")) return "procedural";
  if (m.includes("concurs")) return "concurrence";
  if (m.includes("conference committee report")) return "conference_report";
  if (m.includes("amendment") || m === "amended" || m.startsWith("amended ")) return "amendment";
  if (m.includes("rule suspended") || m.includes("three day rule")) return "rule_suspension";
  if (m.includes("passed to engrossment") || m.includes("passed to 3rd reading") || m.includes("passed to third reading"))
    return "second_reading";
  if (/^passed\b/.test(m) || /^adopted\b/.test(m) || /^failed of adoption\b/.test(m) || /^failed to pass\b/.test(m))
    return "final_passage";
  if (m.startsWith("motion") || m.includes("postponed") || m.includes("rule adopted")) return "procedural";
  return "unknown";
}

export type VoteOutcome = "succeeded" | "failed" | "unknown";

/** Whether the question carried, read from the official wording. Never inferred from counts. */
export function voteOutcome(motion: string | null): VoteOutcome {
  const m = (motion ?? "").toLowerCase();
  if (!m) return "unknown";
  if (/\bfail(s|ed)?\b/.test(m) || m.includes("not adopted")) return "failed";
  if (/(passed|adopted|adopts|prevails|concurs|tabled|amended|suspended|postponed)/.test(m)) return "succeeded";
  return "unknown";
}

/** Plain explanation of what the official wording means. */
export function outcomeExplanation(motion: string | null): string {
  const m = (motion ?? "").toLowerCase();
  if (m.includes("amendment tabled"))
    return "A motion to table (set aside) the amendment carried, so the amendment was not added.";
  if (m.includes("fails of adoption") || m.includes("failed of adoption")) return "The question was not adopted.";
  if (m.includes("amendment adopted") || m === "amended" || m.startsWith("amended ")) return "The amendment was added to the bill.";
  if (m.includes("amendment amended")) return "An amendment to a pending amendment was adopted.";
  if (m.includes("passed to engrossment")) return "The House passed the bill on second reading; it moves to third reading.";
  if (m.includes("passed to 3rd reading") || m.includes("passed to third reading"))
    return "The House passed the measure on second reading; it moves to third reading.";
  if (m.includes("concurs")) return "The House agreed to the Senate's changes, so both chambers have passed the same text.";
  if (m.includes("conference committee report")) return "The House adopted the compromise version negotiated by a conference committee.";
  if (m.includes("three day rule suspended")) return "The House suspended the constitutional rule that bills be read on three separate days.";
  if (/^passed\b/.test(m)) return "The House passed the measure on final passage in this chamber.";
  if (/^adopted\b/.test(m)) return "The House adopted the resolution.";
  if (m.includes("postponed")) return "The House postponed consideration.";
  if (m.includes("motion prevails")) return "The motion carried. The official journal states what the motion was.";
  if (m.includes("motion fails")) return "The motion did not carry. The official journal states what the motion was.";
  return "See the official journal for the question voted on.";
}

// ---------------------------------------------------------------------------
// Passage thresholds
// ---------------------------------------------------------------------------

export type Threshold = {
  /** What the rule requires, in words. */
  rule: string;
  /** Yeas needed given this vote's counts; null when the rule can't be turned into a number from the record. */
  required: number | null;
  /** The basis of `required`, e.g. "members voting". */
  basis: string | null;
  source: { label: string; url: string };
};

type Counts = { yeas: number | null; nays: number | null; present_not_voting: number | null; absent: number | null };

/**
 * The threshold for a record vote, only where the record settles which rule
 * applies. Returns null with no number when it depends on facts the record
 * doesn't show (for example, which reading an amendment was offered on).
 */
export function voteThreshold(kind: VoteKind, billType: string, chamber: Chamber, counts: Counts): Threshold | null {
  const joint = billType === "HJR" || billType === "SJR";
  const voting = counts.yeas !== null && counts.nays !== null ? counts.yeas + counts.nays : null;
  const present = voting !== null && counts.present_not_voting !== null ? voting + counts.present_not_voting : null;
  if (joint && (kind === "final_passage" || kind === "second_reading")) {
    return {
      rule: `A joint resolution proposing a constitutional amendment needs two-thirds of all members (${Math.ceil(
        (CHAMBER_SEATS[chamber] * 2) / 3,
      )} of ${CHAMBER_SEATS[chamber]}); other joint resolutions need a simple majority. The record doesn't say which this is, so no line is drawn.`,
      required: null,
      basis: null,
      source: TLC_PROCESS_GUIDE,
    };
  }
  if (kind === "final_passage" && !joint) {
    return {
      rule: "A bill passes with a simple majority: more yeas than nays among members voting.",
      required: voting === null ? null : Math.floor(voting / 2) + 1,
      basis: "members voting",
      source: TLC_PROCESS_GUIDE,
    };
  }
  if (kind === "rule_suspension") {
    return {
      rule: "Suspending the constitutional three-day rule takes four-fifths of the members present and voting.",
      required: voting === null ? null : Math.ceil((voting * 4) / 5),
      basis: "members present and voting",
      source: TLC_PROCESS_GUIDE,
    };
  }
  if (kind === "amendment") {
    return {
      rule: `An amendment needs a simple majority of members present and voting on second reading, but two-thirds of members present on third reading${
        present !== null ? ` (${Math.ceil((present * 2) / 3)} of ${present} here)` : ""
      }. The record doesn't say which reading this was, so no line is drawn.`,
      required: null,
      basis: null,
      source: TLC_PROCESS_GUIDE,
    };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Seats
// ---------------------------------------------------------------------------

export type Seat = {
  key: string;
  name: string;
  party: string | null;
  district: string | null;
  /** Recorded vote; undefined when the figure isn't about a vote. */
  choice?: string;
  /** False for a placeholder where we have no member record (never called vacant without verification). */
  hasRecord: boolean;
  /**
   * Preview of an incoming Legislature only (lib/legislature-preview.ts): where the seat stands before members take
   * office. "unconfirmed" and "opening" seats carry no name or party, so nothing is guessed.
   */
  status?: SeatStatus;
  /** One sentence on this seat's standing in a preview ("Recount underway."). */
  note?: string;
  /** Who held the seat in the previous Legislature, by that Legislature's records. */
  previous?: { name: string; party: string | null } | null;
};

export type SeatStatus = "continuing" | "returning" | "member_elect" | "unconfirmed" | "opening";
/** A preview seat whose next holder isn't known: drawn as "Not yet known", never with a party. */
export const isPending = (s: Seat) => s.status === "unconfirmed" || s.status === "opening";

export const PARTY_ORDER = ["Democratic", "Republican"];

/** Stable order: party, then district, then name. Positions don't move when the display mode changes. */
export function orderSeats(seats: Seat[]): Seat[] {
  const partyRank = (p: string | null) => {
    if (p === null) return PARTY_ORDER.length + 1;
    const i = PARTY_ORDER.indexOf(p);
    return i === -1 ? PARTY_ORDER.length : i;
  };
  return [...seats].sort(
    (a, b) =>
      Number(!a.hasRecord) - Number(!b.hasRecord) ||
      partyRank(a.party) - partyRank(b.party) ||
      (Number(a.district) || 9999) - (Number(b.district) || 9999) ||
      a.name.localeCompare(b.name),
  );
}

export type Point = { x: number; y: number };

const round3 = (v: number) => Math.round(v * 1000) / 1000;

/**
 * Seat geometry, in SVG user units. Every chart draws seats at the same size and
 * spacing, so a House seat and a Senate seat are the same size on screen when
 * both charts are shown at their natural width (see `chartWidthPercent`).
 */
export const SEAT = (() => {
  const pitch = 10; // centre-to-centre distance between neighbouring seats
  const r = 4; // mark radius, stroke included
  const stroke = Math.max(r * 0.22, 0.5);
  const ringR = r + stroke * 2.2; // selection ring (centre of its stroke)
  const ringStroke = stroke * 1.6;
  const focusR = ringR + ringStroke / 2 + 1.1; // keyboard focus ring, outside the selection ring
  const focusStroke = 1;
  /** Furthest any painted part of a seat reaches from its centre. */
  const extent = focusR + focusStroke / 2;
  return { pitch, r, stroke, ringR, ringStroke, focusR, focusStroke, extent, margin: extent + 0.9 };
})();

export type Box = { x: number; y: number; width: number; height: number };
export type SeatLayout = { points: Point[]; r: number; rows: number; viewBox: Box; baseline?: number };

/**
 * Positions for a conceptual semicircle of n seats, filled left to right by
 * angle so groups form wedges. Not a seating chart. Rows are one seat pitch
 * apart and each row holds only as many seats as fit along its arc, so seats
 * never overlap; the view box is derived from the outermost seat, its
 * selection ring and its focus ring, so nothing is clipped. The baseline sits
 * below the lowest seat's focus ring.
 */
export function hemicycleLayout(n: number): SeatLayout {
  const { pitch, margin, extent } = SEAT;
  if (n <= 0) return { points: [], r: SEAT.r, rows: 0, viewBox: { x: 0, y: 0, width: 2 * margin, height: 2 * margin } };
  const capacity = (radius: number) => Math.floor((Math.PI * radius) / pitch) + 1;
  let rows = 1;
  let radii: number[] = [];
  for (; ; rows++) {
    const inner = Math.round(rows * pitch * 0.9); // inner radius grows with depth, keeping the familiar proportions
    radii = Array.from({ length: rows }, (_, i) => inner + i * pitch);
    if (radii.reduce((a, r) => a + capacity(r), 0) >= n) break;
  }
  // Seats per row in proportion to row length (largest remainder), within each row's capacity.
  const total = radii.reduce((a, b) => a + b, 0);
  const exact = radii.map((r) => (n * r) / total);
  const counts = exact.map((e, i) => Math.min(Math.floor(e), capacity(radii[i])));
  const order = exact.map((e, i) => i).sort((a, b) => exact[b] - Math.floor(exact[b]) - (exact[a] - Math.floor(exact[a])) || b - a);
  for (let left = n - counts.reduce((a, b) => a + b, 0), k = 0; left > 0; k++) {
    const i = order[k % rows];
    if (counts[i] < capacity(radii[i])) {
      counts[i]++;
      left--;
    }
  }
  const outer = radii[rows - 1];
  const cx = outer + margin;
  const cy = outer + margin;
  const all: (Point & { angle: number })[] = [];
  radii.forEach((radius, i) => {
    const c = counts[i];
    for (let j = 0; j < c; j++) {
      const angle = c === 1 ? Math.PI / 2 : Math.PI - (Math.PI * j) / (c - 1);
      // Rounded to 1/1000 of a unit: server and browser trig can differ in the last
      // bits, which would make the hydrated SVG attributes mismatch.
      all.push({ x: round3(cx + radius * Math.cos(angle)), y: round3(cy - radius * Math.sin(angle)), angle });
    }
  });
  all.sort((a, b) => b.angle - a.angle || a.y - b.y);
  const baseline = cy + extent + 0.8;
  return {
    points: all.map(({ x, y }) => ({ x, y })),
    r: SEAT.r,
    rows,
    baseline,
    viewBox: { x: 0, y: 0, width: 2 * cx, height: baseline + 0.8 },
  };
}

/** Positions for a compact grid of n seats, `cols` per row, one pitch apart. */
export function gridLayout(n: number, cols: number): SeatLayout {
  const { pitch, margin } = SEAT;
  const pad = margin - pitch / 2;
  const points = Array.from({ length: n }, (_, i) => ({ x: (i % cols) * pitch + pitch / 2, y: Math.floor(i / cols) * pitch + pitch / 2 }));
  const rows = Math.ceil(n / cols);
  return {
    points,
    r: SEAT.r,
    rows,
    viewBox: { x: -pad, y: -pad, width: cols * pitch + 2 * pad, height: rows * pitch + 2 * pad },
  };
}

/** Grid columns: the same for every chamber, so grid seats are the same size. */
export function gridColumns(n: number): number {
  return Math.max(1, Math.min(10, n));
}

/** Reference widths: the full House at the widest the chart is drawn. */
export const REFERENCE_WIDTH = {
  hemi: hemicycleLayout(CHAMBER_SEATS.house).viewBox.width,
  grid: gridLayout(CHAMBER_SEATS.house, 10).viewBox.width,
};

/**
 * Width of a chart as a percentage of its container: proportional to its view
 * box, so seats are drawn at one scale in every chart. Never wider than the
 * container (a chart with more seats than the House scales down to fit).
 */
export function chartWidthPercent(box: Box, layout: "hemi" | "grid"): number {
  return Math.min(100, (box.width / REFERENCE_WIDTH[layout]) * 100);
}

// ---------------------------------------------------------------------------
// Display categories (party and vote are separate systems)
// ---------------------------------------------------------------------------

export type Fill = "solid" | "hatch" | "dots" | "outline" | "dashed" | "slash";
export type Category = { key: string; label: string; color: string; fill: Fill; description: string };

export type SeatMode = "vote" | "party" | "participation" | "district" | "status";
export const SEAT_MODE_LABELS: Record<SeatMode, string> = {
  status: "Status",
  vote: "Recorded vote",
  party: "Party",
  participation: "Participation",
  district: "District",
};

const NO_RECORD: Category = {
  key: "no_record",
  label: "No member record",
  color: "var(--viz-none)",
  fill: "dashed",
  description: "We have no member record for this seat. This doesn't mean the seat was vacant.",
};

export const VOTE_CATEGORIES: Category[] = [
  { key: "yea", label: "Yea", color: "var(--vote-yea)", fill: "solid", description: "Voted for the question." },
  { key: "nay", label: "Nay", color: "var(--vote-nay)", fill: "hatch", description: "Voted against the question." },
  {
    key: "present_not_voting",
    label: "Present, not voting",
    color: "var(--vote-other)",
    fill: "dots",
    description: "Recorded as present but did not vote. Counts toward a quorum, not toward yeas or nays.",
  },
  { key: "absent", label: "Absent", color: "var(--vote-other)", fill: "outline", description: "Recorded as absent." },
  { key: "excused", label: "Excused", color: "var(--vote-other)", fill: "slash", description: "Recorded as absent with an excuse." },
  { key: "other", label: "Other", color: "var(--vote-other)", fill: "dashed", description: "Another classification in the journal." },
];

export const PARTY_CATEGORIES: Category[] = [
  { key: "Democratic", label: "Democratic", color: "var(--party-dem)", fill: "solid", description: "Democratic Party." },
  { key: "Republican", label: "Republican", color: "var(--party-rep)", fill: "solid", description: "Republican Party." },
  { key: "other_party", label: "Other party", color: "var(--party-other)", fill: "dots", description: "Another party." },
  {
    key: "party_unknown",
    label: "Party not matched",
    color: "var(--viz-none)",
    fill: "outline",
    description: "We couldn't match this member to a party record for this Legislature.",
  },
];

export const PARTICIPATION_CATEGORIES: Category[] = [
  { key: "voted", label: "Voted yea or nay", color: "var(--ink)", fill: "solid", description: "Cast a yea or nay vote." },
  { key: "present", label: "Present, not voting", color: "var(--vote-other)", fill: "dots", description: "Present but did not vote." },
  { key: "away", label: "Absent or excused", color: "var(--vote-other)", fill: "outline", description: "Absent, with or without an excuse." },
  { key: "other", label: "Other", color: "var(--vote-other)", fill: "dashed", description: "Another classification in the journal." },
];

export const DISTRICT_CATEGORIES: Category[] = [
  { key: "district", label: "District known", color: "var(--viz-neutral)", fill: "solid", description: "The member's district is known." },
  {
    key: "district_unknown",
    label: "District not matched",
    color: "var(--viz-none)",
    fill: "outline",
    description: "We couldn't match this member to a district record for this Legislature.",
  },
];

/** Seats in a preview of an incoming Legislature, by where each stands before members take office. */
export const STATUS_CATEGORIES: Category[] = [
  {
    key: "returning",
    label: "Returning",
    color: "var(--viz-neutral)",
    fill: "solid",
    description: "A sitting member who was re-elected, or a senator whose term continues.",
  },
  { key: "member_elect", label: "Member-elect", color: "var(--ink)", fill: "hatch", description: "Elected to a seat they don't hold now." },
];

const PENDING: Category = {
  key: "pending",
  label: "Not yet known",
  color: "var(--viz-none)",
  fill: "slash",
  description: "The result isn't confirmed here, or the seat is expected to open. No name or party is shown.",
};

export function categoriesFor(mode: SeatMode): Category[] {
  const base = {
    vote: VOTE_CATEGORIES,
    party: PARTY_CATEGORIES,
    participation: PARTICIPATION_CATEGORIES,
    district: DISTRICT_CATEGORIES,
    status: STATUS_CATEGORIES,
  }[mode];
  return [...base, PENDING, NO_RECORD];
}

export function seatCategory(seat: Seat, mode: SeatMode): string {
  if (!seat.hasRecord) return "no_record";
  if (isPending(seat) && mode !== "district") return "pending";
  switch (mode) {
    case "status":
      return seat.status === "member_elect" ? "member_elect" : "returning";
    case "vote":
      return VOTE_CATEGORIES.some((c) => c.key === seat.choice) ? seat.choice! : "other";
    case "party":
      if (!seat.party) return "party_unknown";
      return PARTY_ORDER.includes(seat.party) ? seat.party : "other_party";
    case "participation":
      if (seat.choice === "yea" || seat.choice === "nay") return "voted";
      if (seat.choice === "present_not_voting") return "present";
      if (seat.choice === "absent" || seat.choice === "excused") return "away";
      return "other";
    case "district":
      return seat.district ? "district" : "district_unknown";
  }
}

/** Count of seats in each category, in legend order, omitting empty ones. */
export function tally(seats: Seat[], mode: SeatMode): { category: Category; count: number }[] {
  return categoriesFor(mode)
    .map((category) => ({ category, count: seats.filter((s) => seatCategory(s, mode) === category.key).length }))
    .filter((t) => t.count > 0);
}

/** Party-by-vote table for a roll call. Rows in party order; members without a party last. */
export function partyBreakdown(seats: Seat[]): { party: string; counts: Record<string, number>; total: number }[] {
  const parties = [...PARTY_ORDER, ...new Set(seats.map((s) => s.party).filter((p): p is string => !!p && !PARTY_ORDER.includes(p)))];
  const rows = [...parties, null].map((party) => {
    const members = seats.filter((s) => s.hasRecord && (party === null ? !s.party : s.party === party));
    const counts: Record<string, number> = {};
    for (const c of VOTE_CATEGORIES) counts[c.key] = members.filter((s) => seatCategory(s, "vote") === c.key).length;
    return { party: party ?? "Party not matched", counts, total: members.length };
  });
  return rows.filter((r) => r.total > 0);
}
