import Link from "next/link";
import { FolderSection } from "@/components/admin/folder-section";
import { PageHeader } from "@/components/admin/page-header";
import { IndexRow } from "@/components/admin/index-row";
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
import { formatDate, formatDateTime, isStale } from "@/lib/format";
import { billSlug } from "@/lib/search-params";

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
    <div className="space-y-16 sm:space-y-24">
      <section aria-labelledby="intro">
        <PageHeader
          display
          title={<span id="intro">You shouldn’t need a law degree to understand Texas laws.</span>}
          lead={
            <p>Discover new bills, follow legislative changes and understand what they could mean for your everyday life.</p>
          }
        >
          <div className="flex flex-col gap-6 pt-2 lg:flex-row lg:items-end lg:gap-10">
            <Link href="/bills" className="button self-start px-6 text-base">
              Explore legislation
            </Link>
            <form action="/bills" method="get" role="search" className="w-full max-w-md">
              <label htmlFor="home-q" className="filing-label block text-ink-muted">
                Or find a bill by number or keyword
              </label>
              <div className="mt-1 flex gap-2">
                <input id="home-q" name="q" type="search" placeholder="HB 2, school finance" className="control" />
                <button type="submit" className="button button-secondary shrink-0">
                  Search
                </button>
              </div>
            </form>
          </div>
          <HelpNote id="search.number-vs-keyword" />
          <CoverageNotice />
        </PageHeader>
      </section>

      {!data ? (
        <DataUnavailable />
      ) : (
        <div className="grid-page gap-y-16">
          <FolderSection
            id="filed"
            title="Recently filed"
            size="subsection"
            className="col-span-full lg:col-span-7"
            aside={
              <Link href="/bills" className="link inline-flex min-h-11 items-center">
                All {data.counts.bills.toLocaleString("en-US")} bills
              </Link>
            }
          >
            <p className="text-sm text-ink-muted">
              A <Term id="term.filed">filed</Term> bill is a proposal, not a law.
            </p>
            {data.filed.length === 0 ? (
              <p>No recently filed bills are available.</p>
            ) : (
              <ol>
                {data.filed.map((bill) => (
                  <IndexRow key={bill.id} bill={bill} wide={false} />
                ))}
              </ol>
            )}
          </FolderSection>

          <FolderSection id="actions" title="Latest official actions" size="subsection" className="col-span-full lg:col-span-5">
            <p className="text-sm text-ink-muted">Worded as the official history records it.</p>
            {data.actions.length === 0 ? (
              <p>No recent official actions are available.</p>
            ) : (
              <ol className="divide-y divide-rule border-b border-rule">
                {data.actions.map((a, i) => (
                  <li key={i} className="group relative grid grid-cols-[5rem_minmax(0,1fr)] gap-x-4 py-2.5">
                    <Link
                      href={`/bills/${a.session_id}/${billSlug(a.bill_type, a.bill_number)}`}
                      className="entry-link inline-flex min-h-11 items-start font-meta text-sm font-medium underline decoration-rule underline-offset-4 group-hover:decoration-ink"
                    >
                      {a.identifier}
                      <span className="sr-only">, {a.session_id}</span>
                    </Link>
                    <p className="text-sm">
                      <span className="meta text-ink-muted">
                        {formatDate(a.action_date)}
                        {ACTOR[a.actor] ? ` · ${ACTOR[a.actor]}` : ""}
                      </span>
                      <br />
                      {a.description}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </FolderSection>

          <FolderSection id="enacted" title="Became law" size="subsection" className="col-span-full lg:col-span-7">
            <p className="text-sm text-ink-muted">
              Signed, or became law without a signature. <Term id="term.enacted">Enacted</Term> doesn&apos;t always mean in
              effect: each bill shows its <Term id="term.effective-date">effective date</Term>.
            </p>
            {data.enacted.length === 0 ? (
              <p>No bills on this site have become law. Bills from the 90th Legislature can&apos;t become law before it convenes in January 2027.</p>
            ) : (
              <ol>
                {data.enacted.map((bill) => (
                  <IndexRow key={bill.id} bill={bill} wide={false} />
                ))}
              </ol>
            )}
          </FolderSection>

          <FolderSection id="reading" title="Reading a bill" size="subsection" className="col-span-full lg:col-span-5">
            <p>
              Bills change Texas law by amending existing statutes. On each bill page, text being added is{" "}
              <u>underlined</u> and text being removed is <s>struck through</s>, exactly as in the official documents.
            </p>
            <p>
              Turn on <span className="font-medium">Help Mode</span> at the top of any page for definitions of legislative
              terms and what each status means. It never changes the official record.
            </p>
            <ul className="space-y-1 text-sm">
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
          </FolderSection>
        </div>
      )}

      {data && (
        <section aria-labelledby="freshness" className="space-y-3 border-t border-ink pt-3">
          <h2 id="freshness" className="text-sm font-medium">
            Coverage and last check
          </h2>
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[20rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-ink text-left">
                  <th scope="col" className="py-1.5 pr-3 font-medium">Session</th>
                  <th scope="col" className="py-1.5 pr-3 font-medium">Bills</th>
                  <th scope="col" className="py-1.5 font-medium">Last checked</th>
                </tr>
              </thead>
              <tbody>
                {data.sessions.map((s) => {
                  const f = data.freshness.find((x) => x.session_id === s.id);
                  const stale = isStale(f?.last_successful_at ?? null);
                  return (
                    <tr key={s.id} className="border-b border-rule align-top">
                      <th scope="row" className="py-1.5 pr-3 text-left font-normal">{s.name}</th>
                      <td className="meta py-1.5 pr-3">{Number(s.bill_count).toLocaleString("en-US")}</td>
                      <td className="meta py-1.5">
                        {f?.last_successful_at ? formatDateTime(f.last_successful_at) : "Not yet checked"}
                        {f?.last_successful_at && stale && <span className="ml-1 font-medium text-warning-ink">(stale)</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-ink-muted">
            Checked against the Texas Legislative Council&apos;s official files {COVERAGE.frequency}; not real time.{" "}
            <Link href={`${TRANSPARENCY.path}#sync`} className="link">
              How records are updated
            </Link>
          </p>
        </section>
      )}
    </div>
  );
}
