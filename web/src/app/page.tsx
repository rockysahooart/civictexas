import Link from "next/link";
import { PersonalEdition, PersonalLater } from "@/components/edition/personal-edition";
import { PublicEdition, TakingEffectSection } from "@/components/edition/public-edition";
import { DataUnavailable } from "@/components/notices";
import { TRANSPARENCY } from "@/config/brand";
import { COVERAGE } from "@/config/coverage";
import { getFreshness } from "@/lib/bills";
import { DataUnavailableError } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { getEdition, getLawsTakingEffect } from "@/lib/impact/server";
import { publicStories } from "@/lib/impact/edition";
import { billHref } from "@/components/edition/story";
import { STANDING_LABELS, legalStanding } from "@/lib/help/status-guidance";
import { keepLastWordsTogether } from "@/lib/typography";

export const dynamic = "force-dynamic";

/** Today in Texas, as YYYY-MM-DD: official dates are Texas dates. */
const texasToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());
const texasDateline = () =>
  new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(new Date());

async function loadEdition() {
  try {
    const [edition, laws, freshness] = await Promise.all([getEdition(), getLawsTakingEffect(texasToday()), getFreshness()]);
    return { edition, laws, freshness };
  } catch (error) {
    if (error instanceof DataUnavailableError) return null;
    throw error;
  }
}

/**
 * The front page, as an edition: what could change, for whom, and where it stands. The reader's own edition comes
 * first and changes as they choose; "What's changing in Texas" is the same for everyone and always shown. Only
 * bills whose reviewed summary meets the eligibility rule appear here; every other bill is in the register.
 */
export default async function Home() {
  const data = await loadEdition();
  const lastChecked = data?.freshness
    .map((f) => f.last_successful_at)
    .filter((d): d is Date => d !== null)
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())
    .at(-1);
  const today = texasToday();
  const next = data?.edition.sessions.find((s) => s.start_date && s.start_date > today) ?? null;
  const leading = data ? publicStories(data.edition.bills, 3) : [];

  return (
    <div className="doc-flow">
      <section aria-labelledby="front" className="grid-page gap-y-5">
        <p className="type-label col-span-full text-kraft">
          Front page · <span className="tabular-nums">{texasDateline()}</span>
        </p>
        <h1 id="front" className="type-display col-span-full lg:col-span-10 3xl:col-span-12">
          What the Texas Legislature could change, <span className="text-kraft">and who it could affect.</span>
        </h1>
        <p className="type-lede col-span-full max-w-[46rem] lg:col-span-7 3xl:col-span-9">
          Every story here comes from a bill’s reviewed summary, which cites the bill text, and from the Legislature’s
          own record. Proposals are marked as proposals; nothing here is law unless it says so.
        </p>
        {leading.length > 0 && (
          <section aria-labelledby="leading-heading" className="col-span-full space-y-3 lg:col-span-5 3xl:col-span-7">
            <h2 id="leading-heading" className="type-label text-ink-muted">
              Leading today
            </h2>
            <ol className="space-y-3">
              {leading.map((b) => (
                <li key={`${b.session_id}-${b.identifier}`} className="space-y-0.5">
                  <Link href={billHref(b)} className="type-headline-brief story__link block">
                    {keepLastWordsTogether(b.analysis.headline)}
                  </Link>
                  <p className="meta text-ink-muted">
                    {b.identifier} · {STANDING_LABELS[legalStanding(b.status, b.bill_type)]}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        )}
      </section>

      {!data ? (
        <DataUnavailable />
      ) : (
        <>
          <PersonalEdition />
          <PublicEdition bills={data.edition.bills} />
          <PersonalLater />
          <TakingEffectSection
            laws={data.laws}
            bills={data.edition.bills}
            nextSession={next?.start_date ? { name: next.name, start_date: next.start_date } : null}
          />
        </>
      )}

      <section aria-labelledby="utilities-heading" id="find" className="grid-page gap-y-6">
        <h2 id="utilities-heading" className="section-head type-section col-span-full lg:col-span-4 3xl:col-span-5">
          Every bill, and the record behind this page
        </h2>
        <div className="col-span-full space-y-4 lg:col-span-8 3xl:col-span-11">
          <form action="/bills" method="get" role="search" className="max-w-[40rem] space-y-2">
            <label htmlFor="home-q" className="type-label block text-ink-muted">
              Find a bill by number or words
            </label>
            <div className="flex gap-2">
              <input id="home-q" name="q" type="search" placeholder="HB 2 or school finance" className="control control-search" />
              <button type="submit" className="button button-secondary min-h-[var(--control-h)] shrink-0">
                Search
              </button>
            </div>
          </form>
          <p className="measure text-sm">
            {data && (
              <>
                {data.edition.total.toLocaleString("en-US")} bills on record; {data.edition.bills.length} have a complete,
                cited analysis and appear on this page.{" "}
              </>
            )}
            <Link href="/bills" className="link">
              The register of every bill
            </Link>{" "}
            ·{" "}
            <Link href="/awaiting-impact-analysis" className="link">
              Bills awaiting analysis
            </Link>{" "}
            ·{" "}
            <Link href="/legislature" className="link">
              The Legislature
            </Link>
          </p>
          <p className="meta text-ink-muted">
            {COVERAGE.sessions} Checked {COVERAGE.frequency}
            {lastChecked ? `; last on ${formatDateTime(lastChecked)}` : ""}. Not real time.{" "}
            <Link href={`${TRANSPARENCY.path}#sync`} className="link">
              Status of records
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
