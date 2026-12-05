import Link from "next/link";
import { cleanActionText } from "@/components/admin/index-row";
import { LaneList, LaneRow, SectionModule } from "@/components/admin/lane-list";
import { StatusStamp } from "@/components/admin/status-stamp";
import { HelpNote } from "@/components/help/help-note";
import { Term } from "@/components/help/term";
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
      {/* A02 home: the headline, lede and ways in on the left (columns 1-7); the
          "Status of records" sheet on the right (columns 8-12). Phones stack them. */}
      <section aria-labelledby="intro" className="grid-page gap-y-10">
        <div className="col-span-full space-y-3 lg:col-span-7 3xl:col-span-10">
          <p className="type-label text-kraft">{folderKicker("/")}</p>
          <h1 id="intro" className="type-display">
            You shouldn’t need a law degree <span className="text-kraft">to understand Texas laws.</span>
          </h1>
          <p className="type-lede max-w-[45rem]">
            Discover new bills, follow legislative changes and understand what they could mean for your everyday life.
          </p>
          <div className="space-y-6 pt-5">
            <Link href="/bills" className="button inline-flex">
              Explore legislation
            </Link>
            <form action="/bills" method="get" role="search" className="max-w-[40rem]">
              <label htmlFor="home-q" className="type-label block text-ink-muted">
                Find a bill
              </label>
              <div className="mt-1.5 flex gap-2">
                <input id="home-q" name="q" type="search" placeholder="HB 2 or school finance" className="control control-search" />
                <button type="submit" className="button button-secondary min-h-[var(--control-h)] shrink-0">
                  Search
                </button>
              </div>
            </form>
          </div>
        </div>
        {data && (
          <section aria-labelledby="freshness-heading" id="freshness" className="col-span-full space-y-4 self-start border border-ink bg-surface p-5 sm:p-6 lg:col-span-5 3xl:col-span-6">
            <h2 id="freshness-heading" className="part-bar">
              Status of records
            </h2>
            <p className="text-sm leading-normal">
              {COVERAGE.sessions} Not real time.{" "}
              <Link href={`${TRANSPARENCY.path}#coverage`} className="link">
                What&apos;s included
              </Link>
            </p>
            <table className="w-full border-y border-ink text-sm">
              <caption className="sr-only">Sessions on this site</caption>
              <thead>
                <tr className="border-b border-ink text-left">
                  <th scope="col" className="type-label py-2 pr-3 font-medium text-ink-muted">Session</th>
                  <th scope="col" className="type-label py-2 pr-3 text-right font-medium text-ink-muted">Bills</th>
                  <th scope="col" className="type-label py-2 font-medium text-ink-muted">Last checked</th>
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
                        <span className="font-meta font-semibold">{s.id}</span>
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
                {data.filed.map((bill, i) => (
                  <LaneRow
                    key={bill.id}
                    entry={i + 1}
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
                {data.enacted.map((bill, i) => (
                  <LaneRow
                    key={bill.id}
                    entry={i + 1}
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

        </div>
      )}
    </div>
  );
}
