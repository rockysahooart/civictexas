import Link from "next/link";
import { FilingLabel } from "@/components/admin/filing-label";
import { FolderSection } from "@/components/admin/folder-section";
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
    <div className="space-y-12">
      <section aria-labelledby="intro" className="space-y-5">
        <FilingLabel>Texas Legislature · Public record index</FilingLabel>
        <h1 id="intro" className="max-w-3xl text-[2rem] leading-[1.05] sm:text-5xl">
          See what Texas lawmakers file, change and pass.
        </h1>
        <p className="max-w-2xl text-lg text-ink-muted">
          Search bills in the Texas Legislature and follow them from filing to law: what each bill says, where it stands,
          who wrote it, whether it became law and when it takes effect. Every fact links to its official source.
        </p>
        <form action="/bills" method="get" role="search" className="max-w-2xl border-2 border-ink bg-surface p-3">
          <label htmlFor="home-q" className="filing-label block text-ink">
            Find a bill by number or keyword
          </label>
          <div className="mt-1.5 flex gap-2">
            <input id="home-q" name="q" type="search" placeholder="HB 2, school finance" className="control" />
            <button type="submit" className="button shrink-0">
              Search
            </button>
          </div>
        </form>
        <HelpNote id="search.number-vs-keyword" className="max-w-2xl" />
        <CoverageNotice className="max-w-2xl" />
      </section>

      {!data ? (
        <DataUnavailable />
      ) : (
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-x-10">
          <FolderSection id="filed" title="Recently filed" label="A">
            <p className="text-sm text-ink-muted">
              Newest bills and joint resolutions by filing date. A <Term id="term.filed">filed</Term> bill is a proposal,
              not a law.
            </p>
            {data.filed.length === 0 ? (
              <p>No recently filed bills are available.</p>
            ) : (
              <ol>
                {data.filed.map((bill) => (
                  <IndexRow key={bill.id} bill={bill} />
                ))}
              </ol>
            )}
            <Link href="/bills" className="link inline-flex min-h-11 items-center font-semibold">
              Search all {data.counts.bills.toLocaleString("en-US")} bills
            </Link>
          </FolderSection>

          <FolderSection id="actions" title="Latest official actions" label="B">
            <p className="text-sm text-ink-muted">What changed most recently, worded exactly as the official history records it.</p>
            {data.actions.length === 0 ? (
              <p>No recent official actions are available.</p>
            ) : (
              <ol className="divide-y divide-rule border-y border-rule">
                {data.actions.map((a, i) => (
                  <li key={i} className="grid grid-cols-[auto_1fr] gap-x-3 py-2.5">
                    <Link
                      href={`/bills/${a.session_id}/${billSlug(a.bill_type, a.bill_number)}`}
                      className="inline-flex min-h-11 items-start font-meta text-sm font-semibold underline decoration-rule decoration-2 underline-offset-4 hover:decoration-accent"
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

          <FolderSection id="enacted" title="Became law" label="C">
            <p className="text-sm text-ink-muted">
              Bills whose official history shows they were signed or became law without a signature. <Term id="term.enacted">Enacted</Term>{" "}
              doesn&apos;t always mean in effect: each bill page shows the <Term id="term.effective-date">effective date</Term>{" "}
              the official history records.
            </p>
            {data.enacted.length === 0 ? (
              <p>No bills on this site have become law. Bills from the 90th Legislature can&apos;t become law before it convenes in January 2027.</p>
            ) : (
              <ol>
                {data.enacted.map((bill) => (
                  <IndexRow key={bill.id} bill={bill} />
                ))}
              </ol>
            )}
          </FolderSection>

          <FolderSection id="reading" title="Learn to read a bill" label="D">
            <p>
              Bills change Texas law by amending existing statutes. On each bill page, text being added is{" "}
              <u>underlined</u> and text being removed is <s>struck through</s>, exactly as in the official documents.
            </p>
            <p>
              Turn on <strong>Help Mode</strong> at the top of any page for definitions of legislative terms, a guide to
              reading bill text, and what each status means. It never changes the official record.
            </p>
            <ul className="space-y-1 text-sm">
              <li>
                <Link href={`${TRANSPARENCY.path}#status`} className="link inline-flex min-h-11 items-center font-semibold">
                  How we describe a bill&apos;s status
                </Link>
              </li>
              <li>
                <Link href="/legislature" className="link inline-flex min-h-11 items-center font-semibold">
                  Who serves in the House and Senate
                </Link>
              </li>
            </ul>
          </FolderSection>
        </div>
      )}

      {data && (
        <section aria-labelledby="freshness" className="space-y-3 border-t-2 border-ink pt-6">
          <h2 id="freshness" className="filing-label text-ink">
            Coverage and last check
          </h2>
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[20rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-ink text-left">
                  <th scope="col" className="py-1.5 pr-3 font-semibold">Session</th>
                  <th scope="col" className="py-1.5 pr-3 font-semibold">Bills</th>
                  <th scope="col" className="py-1.5 font-semibold">Last checked</th>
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
                        {f?.last_successful_at && stale && <span className="ml-1 font-semibold text-warning-ink">(stale)</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="meta text-ink-muted">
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
