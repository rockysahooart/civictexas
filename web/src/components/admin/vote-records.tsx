import { FilingLabel } from "@/components/admin/filing-label";
import { HelpNote } from "@/components/help/help-note";
import { Term } from "@/components/help/term";
import { Figure } from "@/components/viz/figure";
import { PartyBreakdown } from "@/components/viz/party-breakdown";
import { SeatChart } from "@/components/viz/seat-chart";
import { VoteTally } from "@/components/viz/vote-tally";
import type { CommitteeRow, FloorVote } from "@/lib/bills";
import { formatDate } from "@/lib/format";
import {
  HOUSE_JOURNAL,
  OPEN_STATES,
  type Chamber,
  type Seat,
  VOTE_KIND_LABELS,
  classifyVote,
  outcomeExplanation,
  voteOutcome,
  voteThreshold,
} from "@/lib/legislature";
import { groupByChoice, listMatchesTotals, memberLabel } from "@/lib/members";

const chamberName = (c: string) => (c === "house" ? "House" : "Senate");
const slug = (s: string) => s.replace(/[^a-zA-Z0-9]/g, "");

export function CommitteeVotes({ committees }: { committees: CommitteeRow[] }) {
  return (
    <ul className="divide-y divide-rule border-y border-rule">
      {committees.map((c) => (
        <li key={`${c.chamber}-${c.name}`} className="space-y-1.5 py-2.5">
          <p className="font-semibold">
            {chamberName(c.chamber)} {c.name}
          </p>
          {c.status && <p className="text-sm">{c.status}</p>}
          {c.yeas !== null && (
            <>
              <p className="filing-label text-ink-muted">Committee vote</p>
              <VoteTally prefix={`cv-${slug(c.chamber + c.name)}`} counts={c} yeaLabel="Ayes" nayLabel="Nays" absentLabel="Absent" />
            </>
          )}
        </li>
      ))}
      <li className="py-2 text-sm text-ink-muted">
        Committee membership and each member&apos;s committee vote aren&apos;t loaded yet, so committee votes are shown as
        totals.
      </li>
    </ul>
  );
}

/**
 * Official record votes, newest first. Each shows what the question was, the
 * official result and totals; where the House Journal's member list adds up to
 * its totals, a seat diagram and party breakdown follow. Otherwise the totals
 * stand alone: we never invent individual votes.
 */
export function RecordVoteList({
  votes,
  billType,
  sessionLabel,
  visible = 3,
}: {
  votes: FloorVote[];
  billType: string;
  sessionLabel: string;
  visible?: number;
}) {
  const row = (v: FloorVote, i: number) => {
    const kind = classifyVote(v.motion);
    const outcome = voteOutcome(v.motion);
    const chamber = v.chamber as Chamber;
    const threshold = voteThreshold(kind, billType, chamber, v);
    const listOk = v.records.length > 0 && listMatchesTotals(v, v.records);
    const id = slug(`${v.chamber}${v.source_reference}`);
    const seats: Seat[] = v.records.map((r) => ({
      key: r.voter_name,
      name: r.voter_name,
      party: r.party,
      district: r.district,
      choice: r.choice,
      hasRecord: true,
    }));
    const voteSource = v.source_url ? { label: `House Journal, ${v.source_reference}`, url: v.source_url } : HOUSE_JOURNAL;

    return (
      <li key={`${v.chamber}-${v.source_reference}`} id={`vote-${id}`} className="space-y-2 py-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <span className="meta font-semibold">
            {chamberName(v.chamber)} {v.source_reference}
          </span>
          <span className="meta text-ink-muted">{formatDate(v.vote_date)}</span>
          <span className="filing-label border border-rule px-1.5 py-0.5 text-ink-muted">{VOTE_KIND_LABELS[kind]}</span>
        </div>
        <p>
          <span className="font-semibold">{v.motion ?? "Result not recorded"}</span>
          {outcome !== "unknown" && (
            <span className="meta ml-2 text-ink-muted">({outcome === "succeeded" ? "question carried" : "question failed"})</span>
          )}
        </p>
        <p className="text-sm text-ink-muted">{outcomeExplanation(v.motion)}</p>

        {v.yeas !== null ? (
          <VoteTally prefix={`rv-${id}`} counts={v} threshold={threshold} />
        ) : (
          <p className="text-sm text-ink-muted">
            The official history lists this record vote without totals, and we haven&apos;t matched it to a journal yet.
          </p>
        )}
        {threshold && (
          <p className="text-sm">
            <span className="filing-label mr-1.5 text-ink-muted">Votes needed</span>
            {threshold.rule}{" "}
            <a href={threshold.source.url} className="link meta">
              Source
            </a>
          </p>
        )}
        {v.source_url && (
          <p className="meta text-ink-muted">
            Totals and member votes:{" "}
            <a href={v.source_url} className="link">
              House Journal<span className="sr-only">, {v.source_reference}</span>
            </a>
          </p>
        )}

        {v.records.length > 0 && !listOk && (
          <p className="border-l-4 border-warning-ink bg-warning px-3 py-1.5 text-sm text-warning-ink">
            The member list doesn&apos;t match these totals, so no seat diagram is drawn. Check the journal for the
            official record.
          </p>
        )}

        {v.records.length > 0 && (
          <details>
            <summary className="min-h-11 py-2 text-sm font-semibold">
              {listOk ? "Seat diagram and member votes" : "Member list as printed"}
              <span className="sr-only"> for {v.source_reference}</span>
            </summary>
            <div className="space-y-3 pt-1">
              {listOk && (
                <Figure
                  number={`02.${i + 1}`}
                  title={`${chamberName(v.chamber)} ${v.source_reference}: ${VOTE_KIND_LABELS[kind].toLowerCase()}`}
                  sources={[
                    { label: voteSource.label, url: voteSource.url, note: "votes, official" },
                    { label: OPEN_STATES.label, url: OPEN_STATES.url, note: "party and district" },
                  ]}
                  caption={
                    <>
                      {v.records.length} members listed in the journal: {v.yeas} yeas, {v.nays ?? 0} nays,{" "}
                      {v.present_not_voting ?? 0} present not voting, {v.absent ?? 0} absent or excused.
                    </>
                  }
                >
                  <SeatChart
                    seats={seats}
                    chamber={chamber}
                    sessionLabel={sessionLabel}
                    modes={["vote", "party", "participation", "district"]}
                    initialMode="vote"
                    label={`${chamberName(v.chamber)} record vote ${v.source_reference}`}
                    voteSource={voteSource}
                    memberSource={OPEN_STATES}
                  />
                  <PartyBreakdown seats={seats} caption="Recorded votes by party" />
                </Figure>
              )}
              <div className="space-y-2 text-sm">
                <p className="filing-label text-ink-muted">Every member, by recorded vote</p>
                {groupByChoice(v.records).map((g) => (
                  <div key={g.choice}>
                    <p className="filing-label text-ink">
                      {g.label} ({g.records.length})
                    </p>
                    <p>{g.records.map((r) => memberLabel(r.voter_name, r.party, r.district)).join("; ")}</p>
                  </div>
                ))}
              </div>
            </div>
          </details>
        )}
      </li>
    );
  };
  const head = votes.slice(0, visible);
  const rest = votes.slice(visible);
  return (
    <div className="space-y-2">
      <FilingLabel>
        <Term id="term.record-vote">Record votes</Term> ({votes.length})
      </FilingLabel>
      <HelpNote id="viz.question" />
      <HelpNote id="viz.choices" />
      <HelpNote id="viz.threshold" />
      <HelpNote id="viz.outcome" />
      <HelpNote id="viz.symbols" />
      <ul className="divide-y divide-rule border-y border-rule">{head.map((v, i) => row(v, i))}</ul>
      {rest.length > 0 && (
        <details>
          <summary className="min-h-11 py-2 text-sm font-semibold">Show {rest.length} more record votes</summary>
          <ul className="divide-y divide-rule border-b border-rule">{rest.map((v, i) => row(v, i + visible))}</ul>
        </details>
      )}
    </div>
  );
}
