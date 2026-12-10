// The 90th Legislature before it takes office: who is expected in each seat, from the Secretary of State's
// November 3, 2026 returns (scripts/legislature_90_preview.py builds data/legislature-90-preview.json).
//
// Nothing in it is certified. Each chamber canvasses its own members' returns on the first day of the session
// (January 12, 2027), so the preview names a member-elect only where the leader's margin is at least 1% of the votes
// cast. Closer races, recounts and seats expected to open carry no name or party. The preview steps aside on its own
// once member records for the 90th Legislature are stored (getLegislaturesWithMembers() includes 90).
import data from "@/data/legislature-90-preview.json";
import type { Chamber, Seat, SeatStatus } from "./legislature";

export type PreviewSeatRecord = {
  chamber: Chamber;
  district: string;
  status: SeatStatus;
  name?: string;
  party?: string;
  previous: { name: string; party: string | null } | null;
  contested?: boolean;
  reason?: "close" | "recount" | "statewide";
  office?: string;
  note_source?: string;
  seatedMidTerm?: { name: string; party: string; source: string };
};

export const PREVIEW = {
  legislature: data.legislature,
  name: "90th Legislature",
  source: data.source as { label: string; url: string; updated: string | null; sha256: string },
  closeMargin: data.closeMargin,
  /** First day of the 90th regular session, when members take office and each chamber canvasses its returns. */
  takesOffice: data.takesOffice,
  seats: data.seats as PreviewSeatRecord[],
};

/** The preview applies until member records for its Legislature are stored. */
export function previewApplies(stored: number[]): boolean {
  return !stored.includes(PREVIEW.legislature);
}

/** On and after the day members take office, the page opens on the incoming Legislature rather than the outgoing one. */
export function previewIsDefault(now = new Date()): boolean {
  return now >= new Date(`${PREVIEW.takesOffice}T00:00:00-06:00`);
}

export function seatNote(s: PreviewSeatRecord): string | undefined {
  switch (s.status) {
    case "unconfirmed":
      return s.reason === "recount"
        ? "A recount was requested after the count. The result isn't confirmed here."
        : "The top two candidates were within 1% of the votes cast on election-night returns. The result isn't confirmed here.";
    case "opening":
      return `${s.previous?.name ?? "The sitting senator"} was elected ${s.office ?? "to statewide office"} on the same returns, so the seat is expected to open and be filled by special election.`;
    case "continuing":
      return "Not on the 2026 ballot; the senator's term continues. From our 89th Legislature records, which may miss a change since.";
    case "returning":
      return s.seatedMidTerm ? "Won a special election during the 89th Legislature; our 89th records don't show this yet." : undefined;
    default:
      return undefined;
  }
}

export function previewSeats(chamber: Chamber): Seat[] {
  return PREVIEW.seats
    .filter((s) => s.chamber === chamber)
    .map((s) => ({
      key: `p90-${s.chamber}-${s.district}`,
      name: s.name ?? "",
      party: s.party ?? null,
      district: s.district,
      hasRecord: true,
      status: s.status,
      note: seatNote(s),
      previous: s.seatedMidTerm ? { name: s.seatedMidTerm.name, party: s.seatedMidTerm.party } : s.previous,
    }));
}

export function previewCounts(chamber: Chamber) {
  const seats = PREVIEW.seats.filter((s) => s.chamber === chamber);
  const parties: Record<string, number> = {};
  for (const s of seats) if (s.party && s.status !== "unconfirmed" && s.status !== "opening") parties[s.party] = (parties[s.party] ?? 0) + 1;
  const count = (st: SeatStatus) => seats.filter((s) => s.status === st).length;
  return {
    parties,
    pending: count("unconfirmed") + count("opening"),
    unconfirmed: count("unconfirmed"),
    opening: count("opening"),
    memberElect: count("member_elect"),
    returning: count("returning") + count("continuing"),
    total: seats.length,
  };
}
