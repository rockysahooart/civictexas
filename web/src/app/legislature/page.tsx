import type { Metadata } from "next";
import Link from "next/link";
import { ChamberSwitch } from "@/components/chamber-switch";
import { TRANSPARENCY } from "@/config/brand";
import { FolderSection } from "@/components/admin/folder-section";
import { PageHeader } from "@/components/admin/page-header";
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
  title: "The Legislature",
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
          <PageHeader title="The Legislature" />
          <DataUnavailable />
        </div>
      );
    throw error;
  }

  const current = comps.find((c) => c.legislature === asked) ?? comps[0];
  const ignored = Boolean(raw.legislature) && current?.legislature !== asked;

  return (
    <div className="space-y-12 sm:space-y-16">
      <PageHeader
        title="The Legislature"
        lead={
          <>
            Texas has {CHAMBER_SEATS.house} state representatives and {CHAMBER_SEATS.senate} state senators. Every
            Texan has one of each.{" "}
            <a href="https://wrm.capitol.texas.gov/" className="link">
              Find yours
            </a>
            .
          </>
        }
        meta={
          // One line of record facts under the lead: which Legislature, when we checked, and where party comes from.
          current && (
            <p className="measure">
              {current.name}. Members last checked {current.checkedAt ? formatDateTime(current.checkedAt) : "never"}
              {current.checkedAt && isStale(current.checkedAt) && <span className="font-medium text-warning-ink"> (may be out of date)</span>}.
              {comps.length === 1 && " Members of the 90th Legislature will be added after they take office in January 2027."} Party and
              district come from Open States, not the official record.{" "}
              <Link href={`${TRANSPARENCY.path}#sources`} className="link">
                About sources
              </Link>
            </p>
          )
        }
      />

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
                  className="inline-flex min-h-11 items-center border border-control px-3 text-body font-medium no-underline aria-[current=page]:border-select aria-[current=page]:bg-select aria-[current=page]:text-ink-inverse"
                >
                  {c.name}
                </Link>
              ))}
            </nav>
          )}

          {/* Phones and tablets: one chamber at a time, House or Senate (components/chamber-switch.tsx). */}
          <ChamberSwitch
            className="parallel space-y-12 sm:space-y-16 3xl:space-y-0"
            chambers={CHAMBERS.map((chamber, i) => {
            const { seats, recorded } = seatsFor(current, chamber);
            const { parties, unmatched } = partyCounts(current, chamber);
            const total = CHAMBER_SEATS[chamber];
            const majority = Math.floor(total / 2) + 1;
            const members = current.members.filter((m) => m.chamber === chamber);
            return {
              id: chamber,
              label: chamber === "house" ? "House" : "Senate",
              content: (
              <FolderSection id={chamber} title={CHAMBER_NAMES[chamber]}>
                {recorded === 0 ? (
                  <SystemNotice title={`No member records for the ${current.name} ${chamber === "house" ? "House" : "Senate"}`}>
                    <p>Members are added after they take office.</p>
                  </SystemNotice>
                ) : (
                  <>
                    <div className="grid-page gap-y-8">
                    <dl className="col-span-full flex flex-wrap gap-x-10 gap-y-3 text-body lg:col-span-3 lg:flex-col lg:gap-y-5 3xl:col-span-full 3xl:flex-row">
                      {[...PARTY_ORDER, ...Object.keys(parties).filter((p) => !PARTY_ORDER.includes(p))]
                        .filter((p) => parties[p])
                        .map((p) => (
                          <div key={p}>
                            <dt className="text-ink-muted">{p}</dt>
                            <dd className="tabular-nums text-heading">{parties[p]}</dd>
                          </div>
                        ))}
                      {unmatched > 0 && (
                        <div>
                          <dt className="text-ink-muted">Party not matched</dt>
                          <dd className="tabular-nums text-heading">{unmatched}</dd>
                        </div>
                      )}
                      {recorded < total && (
                        <div>
                          <dt className="text-ink-muted">No member record</dt>
                          <dd className="tabular-nums text-heading">{total - recorded}</dd>
                        </div>
                      )}
                    </dl>
                    <div className="col-span-full min-w-0 space-y-4 lg:col-span-9 3xl:col-span-full">
                    {i === 0 && (
                      <>
                        <HelpNote id="viz.composition" />
                        <HelpNote id="viz.party" />
                      </>
                    )}
                    <Figure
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
                      {/* The figure's own caption says how seats are arranged; no help note repeats it. */}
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
                    </div>
                    </div>
                    <details>
                      <summary className="min-h-11 py-2 font-medium">
                        All {recorded} members as a list<span className="sr-only">, {CHAMBER_NAMES[chamber]}</span>
                      </summary>
                      <div className="relative overflow-x-auto">
                        <table className="w-full min-w-[18rem] border-collapse text-body">
                          <thead>
                            <tr className="border-b border-ink text-left">
                              <th scope="col" className="py-1 pr-3 font-medium">District</th>
                              <th scope="col" className="py-1 pr-3 font-medium">Member</th>
                              <th scope="col" className="py-1 font-medium">Party</th>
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
              ),
            };
          })}
          />

          {comps.length > 1 && (
          <FolderSection id="history" title="Composition over time">
            <Figure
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

          {/* The page's limits, in one plain sentence rather than a boxed notice. */}
          <p className="measure text-body text-ink-muted">
            Not included: district maps, because this site doesn&apos;t hold verified district boundaries, and committee
            membership (bill pages show committee votes as totals). Members who joined or left during a session may be
            missing or listed once.
          </p>
        </>
      )}
    </div>
  );
}
