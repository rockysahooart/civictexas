import Link from "next/link";
import { cleanActionText } from "@/components/admin/index-row";
import { LaneList, LaneRow, SectionModule } from "@/components/admin/lane-list";
import { StatusStamp } from "@/components/admin/status-stamp";
import { HelpNote } from "@/components/help/help-note";
import { Term } from "@/components/help/term";
import { DataUnavailable } from "@/components/notices";
import { TRANSPARENCY } from "@/config/brand";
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
      {/* Figma home (72:8712): the headline, lead and ways in, in the reading column. */}
      <section aria-labelledby="intro" className="doc-section">
        <div className="doc-section__head space-y-[var(--space-stack)]">
          <h1 id="intro" className="type-display">
            You shouldn’t need a law degree to understand Texas laws.
          </h1>
          <p className="type-lede max-w-[45rem] text-pretty">
            Discover new bills, follow legislative changes and understand what they could mean for your everyday life.
          </p>
          <div className="space-y-6 pt-[var(--space-stack)]">
            <Link href="/bills" className="button inline-flex">
              Explore legislation
            </Link>
            <form action="/bills" method="get" role="search" className="max-w-[40rem]">
              <label htmlFor="home-q" className="filing-label block">
                Find a bill
              </label>
              <div className="mt-1.5 flex gap-2">
                <input id="home-q" name="q" type="search" placeholder="HB 2 or school finance" className="control control-search" />
                <button type="submit" className="button min-h-[var(--control-h)] shrink-0">
                  Search
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {!data ? (
        <DataUnavailable />
      ) : (
        <>
          <SectionModule
            id="filed"
            title="Recently filed"
            help={<HelpNote id="term.filed" />}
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
            id="freshness"
            title="Coverage"
            help={<HelpNote id="system.coverage" />}
            note={
              <p>
                {COVERAGE.sessions} Not real time.{" "}
                <Link href={`${TRANSPARENCY.path}#coverage`} className="link">
                  What&apos;s included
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
