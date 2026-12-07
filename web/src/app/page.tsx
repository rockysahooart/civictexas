import Link from "next/link";
import { cleanActionText } from "@/components/admin/index-row";
import { LaneList, LaneRow, SectionModule } from "@/components/admin/lane-list";
import { StatusStamp } from "@/components/admin/status-stamp";
import { HelpNote } from "@/components/help/help-note";
import { Term } from "@/components/help/term";
import { LensIndex, ReturningBriefing, StartingPoint } from "@/components/briefing/overview-parts";
import { DataUnavailable } from "@/components/notices";
import { TRANSPARENCY } from "@/config/brand";
import { folderKicker } from "@/config/folders";
import { COVERAGE } from "@/config/coverage";
import {
  getCounts,
  getFreshness,
  getRecentlyEnacted,
  getRecentlyFiled,
  getSessions,
} from "@/lib/bills";
import { DataUnavailableError } from "@/lib/db";
import { formatDate, formatDateTime } from "@/lib/format";
import { recordFreshness } from "@/lib/freshness";
import { billSlug } from "@/lib/search-params";

export const dynamic = "force-dynamic";

async function loadOverview() {
  try {
    const [sessions, freshness, filed, enacted, counts] = await Promise.all([
      getSessions(),
      getFreshness(),
      getRecentlyFiled(5),
      getRecentlyEnacted(4),
      getCounts(),
    ]);
    return { sessions, freshness, filed, enacted, counts };
  } catch (error) {
    if (error instanceof DataUnavailableError) return null;
    throw error;
  }
}

export default async function Home() {
  const data = await loadOverview();

  return (
    <div className="doc-flow">
      {/* Overview: what TexCivic does, in one sentence, then two ways in (My life, My profession). Search and
          the bill register are one step down. The status of records stays beside the statement. */}
      <section aria-labelledby="intro" className="grid-page gap-y-10">
        <div className="col-span-full space-y-3 lg:col-span-7 3xl:col-span-10">
          <p className="type-label text-kraft">{folderKicker("/")}</p>
          <h1 id="intro" className="type-display">
            What the Texas Legislature is doing, <span className="text-kraft">organized around your life and work.</span>
          </h1>
          <p className="type-lede max-w-[45rem]">
            Start from what matters to you, not from a bill number. Every bill comes from the Legislature’s official
            record, and every match says how it was&nbsp;made.
          </p>
        </div>
        {data && (
          <section aria-labelledby="freshness-heading" id="freshness" className="col-span-full space-y-4 self-start lg:col-span-5 3xl:col-span-6">
            <h2 id="freshness-heading" className="part-bar">
              Status of records
            </h2>
            <p className="text-sm leading-normal">
              {COVERAGE.sessions} Not real time.{" "}
              <Link href={`${TRANSPARENCY.path}#coverage`} className="link">
                What&apos;s included
              </Link>
            </p>
            <table className="w-full border-b border-ink text-sm">
              <caption className="sr-only">Sessions on this site</caption>
              <thead>
                <tr className="border-b border-rule text-left">
                  <th scope="col" className="type-label py-2 pr-3 text-ink-muted">Session</th>
                  <th scope="col" className="type-label py-2 pr-3 text-right text-ink-muted">Bills</th>
                  <th scope="col" className="type-label py-2 text-ink-muted">Last checked</th>
                </tr>
              </thead>
              <tbody>
                {data.sessions.map((s) => {
                  const f = data.freshness.find((x) => x.session_id === s.id);
                  const { stale, final } = recordFreshness({
                    billSyncedAt: null,
                    sessionCheckedAt: f?.last_successful_at ?? null,
                    sessionEndDate: s.end_date,
                  });
                  return (
                    <tr key={s.id} className="border-b border-rule align-baseline last:border-b-0">
                      <th scope="row" className="py-2.5 pr-3 text-left font-normal">
                        <span className="tabular-nums font-semibold">{s.id}</span>
                        <span className="block text-xs leading-[1.45] text-ink-muted">{s.name}</span>
                      </th>
                      <td className="meta py-2.5 pr-3 text-right">{Number(s.bill_count).toLocaleString("en-US")}</td>
                      <td className="meta py-2.5">
                        {f?.last_successful_at ? (
                          <>
                            {formatDateTime(f.last_successful_at)}
                            {final && <span className="block text-ink-muted">Final</span>}
                            {stale && <span className="block font-medium text-warning-ink">Overdue</span>}
                          </>
                        ) : (
                          "Not yet checked"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}
      </section>

      <ReturningBriefing />

      <section aria-label="Two ways in" className="grid-page gap-y-12">
        <Door
          kind="circumstances"
          href="/my-life"
          title="My life"
          text="Bills whose reviewed analysis says how they affect households like yours: housing, health care, schooling, family, retirement, disability and work."
          examples={["housing", "healthcare", "education", "family", "retirement", "disability"]}
          all="All 13 circumstances"
        />
        <Door
          kind="professions"
          href="/my-profession"
          title="My profession"
          text="Bills whose reviewed analysis names your occupation or business, grouped by licensing, industry rules, pay, compliance and taxes."
          examples={["small_business", "education", "government", "technology", "independent_professionals"]}
          all="All 10 professions"
        />
      </section>

      {!data ? (
        <DataUnavailable />
      ) : (
        <div className="parallel">
          <SectionModule
            id="filed"
            title="Recently filed"
            help={
              <>
                <HelpNote id="term.filed" />
                <HelpNote id="system.coverage" />
              </>
            }
            note={
              <>
                <p>
                  A <Term id="term.filed">filed</Term> bill is a proposal, not a law.
                </p>
                <p>
                  <Link href="/bills" className="link">
                    All {data.counts.bills.toLocaleString("en-US")} bills
                  </Link>
                </p>
              </>
            }
          >
            {data.filed.length === 0 ? (
              <p>No recently filed bills are available.</p>
            ) : (
              <LaneList>
                {data.filed.map((bill) => (
                  <LaneRow
                    key={bill.id}
                    href={`/bills/${bill.session_id}/${billSlug(bill.bill_type, bill.bill_number)}`}
                    identifier={bill.identifier}
                    srContext={`, ${bill.session_id} session`}
                    tag={bill.session_id}
                    main={bill.caption}
                    stamp={<StatusStamp status={bill.status} />}
                    status={bill.filed_date ? "Filed" : undefined}
                    date={bill.filed_date ? formatDate(bill.filed_date) : undefined}
                  />
                ))}
              </LaneList>
            )}
          </SectionModule>

          <SectionModule
            id="enacted"
            title="Became law"
            note={
              <p>
                Signed, or became law without a signature. <Term id="term.enacted">Enacted</Term> doesn&apos;t always
                mean in effect: each bill shows its <Term id="term.effective-date">effective date</Term>.
              </p>
            }
          >
            {data.enacted.length === 0 ? (
              <p className="measure">
                No bills on this site have become law. Bills from the 90th Legislature can&apos;t become law before it
                convenes in January 2027.
              </p>
            ) : (
              <LaneList>
                {data.enacted.map((bill) => (
                  <LaneRow
                    key={bill.id}
                    href={`/bills/${bill.session_id}/${billSlug(bill.bill_type, bill.bill_number)}`}
                    identifier={bill.identifier}
                    srContext={`, ${bill.session_id} session`}
                    tag={bill.session_id}
                    main={bill.caption}
                    detail={bill.last_action_text ? cleanActionText(bill.last_action_text) : undefined}
                    stamp={<StatusStamp status={bill.status} />}
                    date={bill.status_date ? formatDate(bill.status_date) : undefined}
                  />
                ))}
              </LaneList>
            )}
          </SectionModule>

          <SectionModule
            id="everything"
            title="Everything TexCivic follows"
            note={
              <p>
                Each line counts the bills whose reviewed summary says, citing the text, how they affect that group.
                Topics the analysis doesn&apos;t cover yet say so.{" "}
                <Link href="/awaiting-impact-analysis" className="link">
                  Coverage and bills awaiting analysis
                </Link>
              </p>
            }
          >
            <div className="grid gap-x-[var(--grid-gap)] gap-y-8 md:grid-cols-2">
              <div className="space-y-2">
                <h3 className="type-label text-ink-muted">My life</h3>
                <LensIndex kind="circumstances" />
              </div>
              <div className="space-y-2">
                <h3 className="type-label text-ink-muted">My profession</h3>
                <LensIndex kind="professions" />
              </div>
            </div>
          </SectionModule>

          <SectionModule id="find" title="Find a specific bill" note={<p>If you know the bill number or a topic word.</p>}>
            <form action="/bills" method="get" role="search" className="max-w-[40rem] space-y-3">
              <label htmlFor="home-q" className="type-label block text-ink-muted">
                Bill number or words
              </label>
              <div className="flex gap-2">
                <input id="home-q" name="q" type="search" placeholder="HB 2 or school finance" className="control control-search" />
                <button type="submit" className="button button-secondary min-h-[var(--control-h)] shrink-0">
                  Search
                </button>
              </div>
              <p className="text-sm">
                <Link href="/bills" className="link">
                  Browse all {data.counts.bills.toLocaleString("en-US")} bills
                </Link>{" "}
                ·{" "}
                <Link href="/legislature" className="link">
                  The Legislature and its members
                </Link>
              </p>
            </form>
          </SectionModule>
        </div>
      )}
    </div>
  );
}

function Door({
  kind,
  href,
  title,
  text,
  examples,
  all,
}: {
  kind: "circumstances" | "professions";
  href: string;
  title: string;
  text: string;
  examples: string[];
  all: string;
}) {
  return (
    <section aria-labelledby={`door-${kind}`} className="section-head col-span-full space-y-4 lg:col-span-6 3xl:col-span-8">
      <h2 id={`door-${kind}`} className="type-pillar">
        <Link href={href} className="no-underline hover:underline">
          {title}
        </Link>
      </h2>
      <p className="type-lede max-w-[34rem]">{text}</p>
      <div className="space-y-1">
        <p className="type-label text-ink-muted">Start with</p>
        <ul className="flex flex-wrap gap-x-5">
          {examples.map((id) => (
            <li key={id}>
              <StartingPoint kind={kind} id={id} />
            </li>
          ))}
          <li>
            <Link href={href} className="link inline-flex min-h-11 items-center text-ink-muted">
              {all}
            </Link>
          </li>
        </ul>
      </div>
      <p>
        <Link href={href} className="button">
          Open {title}
        </Link>
      </p>
    </section>
  );
}
