"use client";

import { useState } from "react";
import { type Chamber, type Seat, OPEN_STATES } from "@/lib/legislature";
import { groupByChoice, memberLabel } from "@/lib/members";
import { Figure } from "./figure";
import { PartyBreakdown } from "./party-breakdown";
import { SeatChart } from "./seat-chart";

type Source = { label: string; url: string };
type MemberRecord = { voter_name: string; party: string | null; district: string | null; choice: string };

/**
 * The seat diagram, party breakdown and full member list for one record vote,
 * behind a disclosure. Nothing inside is rendered until the reader first opens
 * it: a bill can have dozens of record votes of 150 members each, and drawing
 * them all up front made long bill pages several megabytes. Totals, the result
 * and the source stay outside, always visible.
 */
export function RecordVoteDetails({
  records,
  listOk,
  chamber,
  sessionLabel,
  reference,
  figureNumber,
  figureTitle,
  counts,
  voteSource,
}: {
  records: MemberRecord[];
  listOk: boolean;
  chamber: Chamber;
  sessionLabel: string;
  /** e.g. "RV#303" */
  reference: string;
  figureNumber: string;
  figureTitle: string;
  counts: { yeas: number | null; nays: number | null; present_not_voting: number | null; absent: number | null };
  voteSource: Source;
}) {
  const [opened, setOpened] = useState(false);
  const chamberName = chamber === "house" ? "House" : "Senate";
  const seats: Seat[] = records.map((r) => ({
    key: r.voter_name,
    name: r.voter_name,
    party: r.party,
    district: r.district,
    choice: r.choice,
    hasRecord: true,
  }));

  return (
    <details onToggle={(e) => e.currentTarget.open && setOpened(true)}>
      <summary className="min-h-11 py-2 text-body font-semibold">
        {listOk ? "Seat diagram and member votes" : "Member list as printed"}
        <span className="sr-only"> for {reference}</span>
      </summary>
      {opened && (
        <div className="space-y-3 pt-1">
          {listOk && (
            <Figure
              number={figureNumber}
              title={figureTitle}
              sources={[
                { label: voteSource.label, url: voteSource.url, note: "votes, official" },
                { label: OPEN_STATES.label, url: OPEN_STATES.url, note: "party and district" },
              ]}
              caption={
                <>
                  {records.length} members listed in the journal: {counts.yeas} yeas, {counts.nays ?? 0} nays,{" "}
                  {counts.present_not_voting ?? 0} present not voting, {counts.absent ?? 0} absent or excused.
                </>
              }
            >
              <SeatChart
                seats={seats}
                chamber={chamber}
                sessionLabel={sessionLabel}
                modes={["vote", "party", "participation", "district"]}
                initialMode="vote"
                label={`${chamberName} record vote ${reference}`}
                voteSource={voteSource}
                memberSource={OPEN_STATES}
              />
              <PartyBreakdown seats={seats} caption="Recorded votes by party" />
            </Figure>
          )}
          <div className="space-y-2 text-body">
            <p className="filing-label text-ink-muted">Every member, by recorded vote</p>
            {groupByChoice(records).map((g) => (
              <div key={g.choice}>
                <p className="filing-label text-ink">
                  {g.label} ({g.records.length})
                </p>
                <p>{g.records.map((r) => memberLabel(r.voter_name, r.party, r.district)).join("; ")}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </details>
  );
}
