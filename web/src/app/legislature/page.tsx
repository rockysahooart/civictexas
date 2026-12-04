import type { Metadata } from "next";
import Link from "next/link";
import { FilingLabel } from "@/components/admin/filing-label";
import { FolderSection } from "@/components/admin/folder-section";
import { SystemNotice } from "@/components/admin/system-notice";
import { HelpNote } from "@/components/help/help-note";
import { DataUnavailable } from "@/components/notices";
import { CompositionComparison } from "@/components/viz/composition-comparison";
import { Figure } from "@/components/viz/figure";
import { SeatChart } from "@/components/viz/seat-chart";
import { type Composition, getComposition, getLegislaturesWithMembers } from "@/lib/composition";
import { DataUnavailableError } from "@/lib/db";
import { formatDateTime, isStale } from "@/lib/format";
import { CHAMBER_NAMES, CHAMBER_SEATS, type Chamber, OPEN_STATES, PARTY_ORDER, type Seat, TX_CONSTITUTION_ART3 } from "@/lib/legislature";
import { partyAbbreviation } from "@/lib/members";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Members of the Legislature",
  description: "Who holds the seats in the Texas House and Senate, by party and district.",
};

const CHAMBERS: Chamber[] = ["house", "senate"];

function seatsFor(c: Composition, chamber: Chamber): { seats: Seat[]; recorded: number } {
  const members = c.members.filter((m) => m.chamber === chamber);
  const seats: Seat[] = members.map((m) => ({
    key: m.legislator_id,
    name: m.full_name ?? m.display_name,
    party: m.party,
    district: m.district,
    hasRecord: true,
  }));
  // Placeholders bring the chart to the chamber's constitutional size. They
  // are labeled "no member record", never "vacant".
  for (let i = members.length; i < CHAMBER_SEATS[chamber]; i++)
    seats.push({ key: `none-${i}`, name: "", party: null, district: null, hasRecord: false });
  return { seats, recorded: members.length };
}

function partyCounts(c: Composition, chamber: Chamber) {
  const parties: Record<string, number> = {};
  let unmatched = 0;
  for (const m of c.members.filter((x) => x.chamber === chamber)) {
    if (m.party) parties[m.party] = (parties[m.party] ?? 0) + 1;
    else unmatched++;
  }
  return { parties, unmatched };
}

export default async function LegislaturePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const asked = Number(Array.isArray(raw.legislature) ? raw.legislature[0] : raw.legislature);

  let legislatures: number[];
  let comps: Composition[];
  try {
    legislatures = await getLegislaturesWithMembers();
    comps = await Promise.all(legislatures.map((n) => getComposition(n)));
  } catch (error) {
    if (error instanceof DataUnavailableError)
      return (
        <div className="space-y-6">
          <h1 className="text-3xl sm:text-4xl">Members of the Legislature</h1>
          <DataUnavailable />
        </div>
      );
    throw error;
  }

  const current = comps.find((c) => c.legislature === asked) ?? comps[0];
  const ignored = Boolean(raw.legislature) && current?.legislature !== asked;

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <FilingLabel>Texas Legislature · House and Senate</FilingLabel>
        <h1 className="text-3xl sm:text-4xl">Members of the Legislature</h1>
        <p className="max-w-2xl text-ink-muted">
          Who holds the seats in each chamber, by party and district. The House has {CHAMBER_SEATS.house} members and the
          Senate {CHAMBER_SEATS.senate}.
        </p>
        <p className="max-w-2xl border-l-4 border-accent bg-surface px-4 py-2.5 text-sm [overflow-wrap:anywhere]">
          <span className="filing-label mr-2 text-accent-deep">Supplementary</span>
          Member party and district come from Open States, not from the official bill records. Where they disagree with
          the official record, the official record wins.
        </p>
      </header>

      {ignored && (
        <SystemNotice tone="warning" title="No member records for that Legislature">
          <p>We don&apos;t have member records for Legislature &quot;{String(raw.legislature)}&quot;. Showing the {current?.name}.</p>
        </SystemNotice>
      )}

      {!current ? (
        <SystemNotice title="No member records are available">
          <p>Bill pages still list authors and sponsors from the official record. <Link href="/bills" className="link">Search bills</Link>.</p>
        </SystemNotice>
      ) : (
        <>
          {legislatures.length > 1 && (
            <nav aria-label="Legislatures" className="flex flex-wrap gap-1.5">
              {comps.map((c) => (
                <Link
                  key={c.legislature}
                  href={`/legislature?legislature=${c.legislature}`}
                  aria-current={c.legislature === current.legislature ? "page" : undefined}
                  className="inline-flex min-h-11 items-center border border-control px-3 text-sm font-semibold no-underline aria-[current=page]:bg-ink aria-[current=page]:text-ink-inverse"
                >
                  {c.name}
                </Link>
              ))}
            </nav>
          )}
          <p className="meta text-ink-muted">
            {current.name} · member records checked {current.checkedAt ? formatDateTime(current.checkedAt) : "never"}
            {comps.length === 1 && " · The 90th Legislature's members are added after they take office in January 2027."}
            {current.checkedAt && isStale(current.checkedAt) && <span className="ml-1 font-semibold text-warning-ink">(may be out of date)</span>}
          </p>

          {CHAMBERS.map((chamber, i) => {
            const { seats, recorded } = seatsFor(current, chamber);
            const { parties, unmatched } = partyCounts(current, chamber);
            const total = CHAMBER_SEATS[chamber];
            const majority = Math.floor(total / 2) + 1;
            const members = current.members.filter((m) => m.chamber === chamber);
            return (
              <FolderSection key={chamber} id={chamber} title={CHAMBER_NAMES[chamber]} label={`0${i + 1}`}>
                {recorded === 0 ? (
                  <SystemNotice title={`No member records for the ${current.name} ${chamber === "house" ? "House" : "Senate"}`}>
                    <p>Members are added after they take office.</p>
                  </SystemNotice>
                ) : (
                  <>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
                      {[...PARTY_ORDER, ...Object.keys(parties).filter((p) => !PARTY_ORDER.includes(p))]
                        .filter((p) => parties[p])
                        .map((p) => (
                          <div key={p}>
                            <dt className="text-ink-muted">{p}</dt>
                            <dd className="meta text-lg font-semibold">{parties[p]}</dd>
                          </div>
                        ))}
                      {unmatched > 0 && (
                        <div>
                          <dt className="text-ink-muted">Party not matched</dt>
                          <dd className="meta text-lg font-semibold">{unmatched}</dd>
                        </div>
                      )}
                      {recorded < total && (
                        <div>
                          <dt className="text-ink-muted">No member record</dt>
                          <dd className="meta text-lg font-semibold">{total - recorded}</dd>
                        </div>
                      )}
                    </dl>
                    {i === 0 && (
                      <>
                        <HelpNote id="viz.composition" />
                        <HelpNote id="viz.party" />
                      </>
                    )}
                    <Figure
                      number={`0${i + 1}.1`}
                      title={`${chamber === "house" ? "House" : "Senate"} seats, ${current.name}`}
                      sources={[
                        { ...OPEN_STATES, note: "members, party and district" },
                        { ...TX_CONSTITUTION_ART3, note: "number of seats" },
                      ]}
                      caption={
                        <>
                          {recorded} of {total} seats have a member record
                          {Object.keys(parties).length > 0 &&
                            `: ${Object.entries(parties)
                              .map(([p, n]) => `${n} ${p}`)
                              .join(", ")}`}
                          . A majority of the full chamber is {majority}.
                          {recorded < total &&
                            ` ${total - recorded} seat${total - recorded === 1 ? "" : "s"} with no member record in our data; this doesn't mean the seat was vacant.`}
                          {recorded > total &&
                            ` More members than seats are listed because membership changed during this Legislature.`}
                        </>
                      }
                    >
                      <HelpNote id="viz.seats" />
                      <SeatChart
                        seats={seats}
                        chamber={chamber}
                        sessionLabel={current.name}
                        modes={["party", "district"]}
                        initialMode="party"
                        label={`${CHAMBER_NAMES[chamber]} seats, ${current.name}`}
                        memberSource={OPEN_STATES}
                      />
                    </Figure>
                    <details>
                      <summary className="min-h-11 py-2 font-semibold">
                        All {recorded} members as a list<span className="sr-only">, {CHAMBER_NAMES[chamber]}</span>
                      </summary>
                      <div className="relative overflow-x-auto">
                        <table className="w-full min-w-[18rem] border-collapse text-sm">
                          <thead>
                            <tr className="border-b border-ink text-left">
                              <th scope="col" className="py-1 pr-3 font-semibold">District</th>
                              <th scope="col" className="py-1 pr-3 font-semibold">Member</th>
                              <th scope="col" className="py-1 font-semibold">Party</th>
                            </tr>
                          </thead>
                          <tbody>
                            {members.map((m) => (
                              <tr key={m.legislator_id} className="border-b border-rule">
                                <td className="meta py-1 pr-3">{m.district ?? "—"}</td>
                                <th scope="row" className="py-1 pr-3 text-left font-normal">{m.full_name ?? m.display_name}</th>
                                <td className="py-1">
                                  {m.party ?? "Not matched"} {m.party && <span className="meta text-ink-muted">({partyAbbreviation(m.party)})</span>}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </details>
                  </>
                )}
              </FolderSection>
            );
          })}

          {comps.length > 1 && (
          <FolderSection id="history" title="Composition over time" label="03">
            <Figure
              number="03.1"
              title="Party composition by Legislature"
              sources={[{ ...OPEN_STATES, note: "members and party" }]}
              caption={
`Member records for ${comps.length} Legislatures.`
              }
            >
              <CompositionComparison
                prefix="cmp"
                rows={comps.flatMap((c) =>
                  CHAMBERS.map((chamber) => ({ legislature: c.name, chamber, ...partyCounts(c, chamber) })),
                )}
              />
            </Figure>
          </FolderSection>
          )}

          <SystemNotice title="Not included on this page">
            <ul className="ml-5 list-disc space-y-1">
              <li>District maps: this site doesn&apos;t hold verified district boundaries.</li>
              <li>Committee membership. Bill pages show committee votes as totals.</li>
              <li>Members who joined or left during a session may be missing or listed once.</li>
            </ul>
          </SystemNotice>
        </>
      )}
    </div>
  );
}
