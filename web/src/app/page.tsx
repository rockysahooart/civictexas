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

  return (
    <div className="doc-flow">
      <section aria-labelledby="front" className="grid-page gap-y-5">
        <p className="col-span-full text-sm text-ink-muted tabular-nums">{texasDateline()}</p>
        <h1 id="front" className="type-display front-title col-span-full lg:col-span-8 3xl:col-span-10">
          {keepLastWordsTogether("What bills in the Texas Legislature could mean for you")}
        </h1>
        {/* Phones and tablets: the standfirst under the headline, as before. */}
        <p className="type-lede col-span-full max-w-[44rem] lg:hidden">
          {keepLastWordsTogether(
            "Plain-language summaries of Texas bills, checked against each bill’s text. Tell us what applies to you, and this page shows the bills relevant to your life and work.",
          )}
        </p>
        {/* Desktop: a shorter standfirst beside the headline, level with its last line, as in a broadsheet; what you
            choose is explained where you choose it. */}
        <p className="type-lede hidden lg:col-span-4 lg:col-start-9 lg:row-start-2 lg:block lg:self-end 3xl:col-span-6 3xl:col-start-11">
          {keepLastWordsTogether("Plain-language summaries of Texas bills, checked against each bill’s text.")}
        </p>
      </section>

      {!data ? (
        <DataUnavailable />
      ) : (
        <>
          {/* The interests and the bills they choose; the shared edition follows the personal results. */}
          <PersonalEdition>
            <PublicEdition bills={data.edition.bills} />
          </PersonalEdition>
          <PersonalLater />
          <TakingEffectSection
            laws={data.laws}
            bills={data.edition.bills}
            nextSession={next?.start_date ? { name: next.name, start_date: next.start_date } : null}
          />
        </>
      )}

      <section aria-labelledby="utilities-heading" id="find" className="grid-page gap-y-6">
        <div className="col-span-full space-y-2 lg:col-span-4 3xl:col-span-5">
          <h2 id="utilities-heading" className="section-head type-section">
            Find a bill
          </h2>
          {data && (
            <p className="text-ink-muted">
              {keepLastWordsTogether(
                `${data.edition.total.toLocaleString("en-US")} bills filed. ${data.edition.bills.length} analyzed so far.`,
              )}
            </p>
          )}
        </div>
        <div className="col-span-full space-y-4 pt-3 lg:col-span-8 3xl:col-span-11">
          <form action="/bills" method="get" role="search" className="max-w-[40rem] space-y-2">
            <label htmlFor="home-q" className="block font-medium">
              Search by bill number or words
            </label>
            <div className="flex gap-2">
              <input id="home-q" name="q" type="search" placeholder="For example, HB 2 or school finance" className="control control-search" />
              <button type="submit" className="button min-h-[var(--control-h)] shrink-0">
                Search
              </button>
            </div>
          </form>
          <ul className="flex flex-wrap gap-x-6">
            <li>
              <Link href="/bills" className="link inline-flex min-h-11 items-center">
                All bills
              </Link>
            </li>
            <li>
              <Link href="/awaiting-impact-analysis" className="link inline-flex min-h-11 items-center">
                Bills not yet analyzed
              </Link>
            </li>
            <li>
              <Link href="/legislature" className="link inline-flex min-h-11 items-center">
                Who’s in the Legislature
              </Link>
            </li>
          </ul>
          <p className="text-sm text-ink-muted">
            {keepLastWordsTogether(
              `${COVERAGE.sessions} We check for updates ${COVERAGE.frequency}${lastChecked ? `; last on ${formatDateTime(lastChecked)}` : ""}.`,
            )}{" "}
            <Link href={`${TRANSPARENCY.path}#sync`} className="link">
              Update status
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
