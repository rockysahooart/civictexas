import Link from "next/link";
import { cleanActionText } from "@/components/admin/index-row";
import { LaneList, LaneRow, SectionModule } from "@/components/admin/lane-list";
import { HelpNote } from "@/components/help/help-note";
import { Term } from "@/components/help/term";
import { CoverageNotice, DataUnavailable } from "@/components/notices";
import { TRANSPARENCY } from "@/config/brand";
import { COVERAGE } from "@/config/coverage";
import {
  getCounts,
  getFreshness,
  getRecentActions,
  getRecentlyEnacted,
  getRecentlyFiled,
  getSessions,
} from "@/lib/bills";
import { DataUnavailableError } from "@/lib/db";
import { formatDate, formatDateTime } from "@/lib/format";
import { recordFreshness } from "@/lib/freshness";
import { billSlug } from "@/lib/search-params";
import { statusLabel } from "@/lib/status";

export const dynamic = "force-dynamic";

async function loadOverview() {
  try {
    const [sessions, freshness, filed, actions, enacted, counts] = await Promise.all([
      getSessions(),
      getFreshness(),
      getRecentlyFiled(5),
      getRecentActions(8),
      getRecentlyEnacted(4),
      getCounts(),
    ]);
    return { sessions, freshness, filed, actions, enacted, counts };
  } catch (error) {
    if (error instanceof DataUnavailableError) return null;
    throw error;
  }
}

const ACTOR = { house: "House", senate: "Senate", executive: "Governor", other: "" } as Record<string, string>;

export default async function Home() {
  const data = await loadOverview();

  return (
    <div className="space-y-20 lg:space-y-28">
      <section aria-labelledby="intro" className="grid-page gap-y-8 lg:gap-y-10">
        <h1 id="intro" className="type-display col-span-full max-w-[21ch] lg:col-span-11">
          You shouldn’t need a law degree to understand Texas laws.
        </h1>
        <p className="col-span-full text-lg leading-snug text-pretty sm:text-xl md:col-span-6 lg:col-span-5">
          Discover new bills, follow legislative changes and understand what they could mean for your everyday life.
        </p>
        <div className="col-span-full space-y-4 md:col-span-6 lg:col-span-5 lg:col-start-6">
          <form action="/bills" method="get" role="search">
            <label htmlFor="home-q" className="filing-label block">
              Find a bill by number or keyword
            </label>
            <div className="mt-1.5 flex gap-2">
              <input id="home-q" name="q" type="search" placeholder="HB 2, school finance" className="control" />
              <button type="submit" className="button shrink-0">
                Search
              </button>
            </div>
          </form>
          <p className="text-sm">
            <Link href="/bills" className="link inline-flex min-h-11 items-center">
              Explore legislation
            </Link>
          </p>
          <HelpNote id="search.number-vs-keyword" />
          <CoverageNotice />
        </div>
      </section>

      {!data ? (
        <DataUnavailable />
      ) : (
        <>
          <SectionModule
            id="filed"
            title="Recently filed"
            note={
              <>
                <p>
                  A <Term id="term.filed">filed</Term> bill is a proposal, not a law.
                </p>
                <p>
                  <Link href="/bills" className="link inline-flex min-h-11 items-center">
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
                    status={statusLabel(bill.status)}
                    date={bill.filed_date ? formatDate(bill.filed_date) : undefined}
                  />
                ))}
              </LaneList>
            )}
          </SectionModule>

          <SectionModule
            id="actions"
            title="Latest official actions"
            note={<p>Worded as the official history records it.</p>}
          >
            {data.actions.length === 0 ? (
              <p>No recent official actions are available.</p>
            ) : (
              <LaneList>
                {data.actions.map((a, i) => (
                  <LaneRow
                    key={i}
                    href={`/bills/${a.session_id}/${billSlug(a.bill_type, a.bill_number)}`}
                    identifier={a.identifier}
                    srContext={`, ${a.session_id}`}
                    tag={a.session_id}
                    main={a.description}
                    status={ACTOR[a.actor] || undefined}
                    date={formatDate(a.action_date)}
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
                    status={statusLabel(bill.status)}
                    date={bill.status_date ? formatDate(bill.status_date) : undefined}
                  />
                ))}
              </LaneList>
            )}
          </SectionModule>

          <SectionModule
            id="reading"
            title="Reading a bill"
            note={
              <ul>
                <li>
                  <Link href={`${TRANSPARENCY.path}#status`} className="link inline-flex min-h-11 items-center">
                    How we describe a bill&apos;s status
                  </Link>
                </li>
                <li>
                  <Link href="/legislature" className="link inline-flex min-h-11 items-center">
                    Who serves in the House and Senate
                  </Link>
                </li>
              </ul>
            }
          >
            <div className="col-span-full grid gap-4 md:grid-cols-subgrid lg:gap-y-0">
              <p className="md:col-span-4 lg:col-span-4">
                Bills change Texas law by amending existing statutes. On each bill page, text being added is{" "}
                <u>underlined</u> and text being removed is <s>struck through</s>, exactly as in the official documents.
              </p>
              <p className="md:col-span-4 lg:col-span-4 lg:col-start-5">
                Turn on <span className="font-medium">Help Mode</span> at the top of any page for definitions of
                legislative terms and what each status means. It never changes the official record.
              </p>
            </div>
          </SectionModule>

          <SectionModule
            id="freshness"
            title="Coverage and last check"
            note={
              <p>
                Checked against the Texas Legislative Council&apos;s official files {COVERAGE.frequency}; not real time.{" "}
                <Link href={`${TRANSPARENCY.path}#sync`} className="link">
                  How records are updated
                </Link>
              </p>
            }
          >
            <LaneList label="Sessions on this site">
              {data.sessions.map((s) => {
                const f = data.freshness.find((x) => x.session_id === s.id);
                const { stale, final } = recordFreshness({
                  billSyncedAt: null,
                  sessionCheckedAt: f?.last_successful_at ?? null,
                  sessionEndDate: s.end_date,
                });
                return (
                  <LaneRow
                    key={s.id}
                    identifier={s.id}
                    main={s.name}
                    detail={`${Number(s.bill_count).toLocaleString("en-US")} bills`}
                    status={
                      f?.last_successful_at ? (
                        <>
                          {final ? "Final; last checked" : "Last checked"}
                          {stale && <span className="ml-1 font-medium text-warning-ink">(overdue)</span>}
                        </>
                      ) : (
                        "Not yet checked"
                      )
                    }
                    date={f?.last_successful_at ? formatDateTime(f.last_successful_at) : undefined}
                  />
                );
              })}
            </LaneList>
          </SectionModule>
        </>
      )}
    </div>
  );
}
