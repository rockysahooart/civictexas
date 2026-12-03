import { FilingLabel } from "@/components/admin/filing-label";
import { Term } from "@/components/help/term";
import type { CommitteeRow, FloorVote, MemberVoteEvent } from "@/lib/bills";
import { formatDate } from "@/lib/format";
import { groupByChoice, memberLabel, resultLabel } from "@/lib/members";

const chamberName = (c: string) => (c === "house" ? "House" : "Senate");

export function CommitteeVotes({ committees }: { committees: CommitteeRow[] }) {
  return (
    <ul className="divide-y divide-rule border-y border-rule">
      {committees.map((c) => (
        <li key={`${c.chamber}-${c.name}`} className="py-2.5">
          <p className="font-semibold">
            {chamberName(c.chamber)} {c.name}
          </p>
          {c.status && <p className="text-sm">{c.status}</p>}
          {c.yeas !== null && (
            <p className="meta text-ink-muted">
              Committee vote: {c.yeas} ayes · {c.nays} nays · {c.present_not_voting} present not voting · {c.absent} absent
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Official record-vote references (number, date, motion). */
export function RecordVoteList({ votes, visible = 4 }: { votes: FloorVote[]; visible?: number }) {
  const row = (v: FloorVote) => (
    <li key={`${v.chamber}-${v.source_reference}`} className="grid grid-cols-[auto_1fr] gap-x-3 py-1.5">
      <span className="meta font-semibold">
        {chamberName(v.chamber)} {v.source_reference}
      </span>
      <span className="text-sm">
        <span className="meta text-ink-muted">{formatDate(v.vote_date)}</span>
        {v.motion ? ` · ${v.motion}` : ""}
      </span>
    </li>
  );
  const head = votes.slice(0, visible);
  const rest = votes.slice(visible);
  return (
    <div>
      <FilingLabel>
        <Term id="term.record-vote">Record votes</Term> ({votes.length})
      </FilingLabel>
      <ul className="mt-1 divide-y divide-rule border-y border-rule">{head.map(row)}</ul>
      {rest.length > 0 && (
        <details className="mt-1">
          <summary className="min-h-11 py-2 text-sm font-semibold">Show {rest.length} more record votes</summary>
          <ul className="divide-y divide-rule border-b border-rule">{rest.map(row)}</ul>
        </details>
      )}
    </div>
  );
}

/** Member-by-member floor votes, when a verified source supplies them. */
export function MemberVotes({ events, sourceNote }: { events: MemberVoteEvent[]; sourceNote: string }) {
  return (
    <div className="space-y-4">
      {events.map((v) => (
        <div key={v.id} className="border border-rule bg-surface p-3">
          <p className="font-semibold">
            {chamberName(v.chamber)} vote · <span className="meta">{formatDate(v.vote_date)}</span>
            {v.motion ? ` · ${v.motion}` : ""}
            {resultLabel(v.result) ? ` (${resultLabel(v.result)})` : ""}
          </p>
          <p className="meta text-ink-muted">
            {v.yeas ?? 0} yeas · {v.nays ?? 0} nays · {v.present_not_voting ?? 0} present not voting · {v.absent ?? 0} absent or excused
          </p>
          {v.records.length > 0 && (
            <details className="mt-2">
              <summary className="min-h-11 py-2 text-sm font-semibold">How each member voted</summary>
              <div className="space-y-2 text-sm">
                {groupByChoice(v.records).map((g) => (
                  <div key={g.choice}>
                    <p className="filing-label text-ink">
                      {g.label} ({g.records.length})
                    </p>
                    <p>{g.records.map((r) => memberLabel(r.voter_name, r.party, r.district)).join(", ")}</p>
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      ))}
      <p className="text-sm text-ink-muted">{sourceNote}</p>
    </div>
  );
}
