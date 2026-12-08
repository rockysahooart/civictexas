import Link from "next/link";
import { PersonalEdition } from "@/components/edition/personal-edition";
import { PublicEdition, TakingEffectSection } from "@/components/edition/public-edition";
import { TypewriterHeadline } from "@/components/edition/typewriter-headline";
import { DataUnavailable } from "@/components/notices";
import { DataUnavailableError } from "@/lib/db";
import { getEdition, getLawsTakingEffect } from "@/lib/impact/server";
import { keepLastWordsTogether } from "@/lib/typography";

export const dynamic = "force-dynamic";

/** The front page headline's sentences, typed in turn. The second is the still headline: what screen readers hear
 *  and what readers who prefer reduced motion see. */
const HEADLINES = [
  "What could change for you in Texas?",
  "Explore legislation relevant to your life.",
  "Know what’s being proposed on your behalf.",
] as const;

/** Today in Texas, as YYYY-MM-DD: official dates are Texas dates. */
const texasToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());
const texasDateline = () =>
  new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(new Date());

async function loadEdition() {
  try {
    const [edition, laws] = await Promise.all([getEdition(), getLawsTakingEffect(texasToday())]);
    return { edition, laws };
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
  const today = texasToday();
  const next = data?.edition.sessions.find((s) => s.start_date && s.start_date > today) ?? null;

  return (
    <div className="doc-flow doc-flow--edition">
      <section aria-labelledby="front" className="grid-page gap-y-5">
        <p className="col-span-full text-body text-ink-muted tabular-nums">{texasDateline()}</p>
        {/* One h1: the sentences are typed in turn in a box held to the tallest; screen readers hear the still one. */}
        <h1 id="front" className="type-display col-span-full lg:col-span-8">
          <TypewriterHeadline phrases={HEADLINES} still={1} />
        </h1>
        {/* Phones and tablets: the standfirst under the headline, as before. */}
        <p className="type-lede col-span-full max-w-[var(--measure)] lg:hidden">
          {keepLastWordsTogether(
            "Plain-language summaries of Texas bills, checked against each bill’s text. Tell us what applies to you, and this page shows the bills relevant to your life and work.",
          )}
        </p>
        {/* Desktop: a shorter standfirst beside the headline, level with its last line, as in a broadsheet; what you
            choose is explained where you choose it. */}
        <p className="type-lede hidden lg:col-span-4 lg:col-start-9 lg:row-start-2 lg:block lg:self-end">
          {keepLastWordsTogether("Plain-language summaries of Texas bills, checked against each bill’s text.")}
        </p>
      </section>

      {!data ? (
        <DataUnavailable />
      ) : (
        <>
          {/* The choices in a sidebar and the bills they find beside them; the shared edition follows the personal
              results in the same reading area. */}
          <PersonalEdition held={data.edition.total} analyzed={data.edition.bills.length}>
            <PublicEdition bills={data.edition.bills} />
          </PersonalEdition>
          <TakingEffectSection
            laws={data.laws}
            bills={data.edition.bills}
            nextSession={next?.start_date ? { name: next.name, start_date: next.start_date } : null}
          />
        </>
      )}

      <section aria-labelledby="utilities-heading" id="find" className="split">
        <div className="split__aside">
          <h2 id="utilities-heading" className="section-head type-section">
            Find a bill
          </h2>
        </div>
        <div className="split__main space-y-4 pt-3">
          <form action="/bills" method="get" role="search" className="max-w-[var(--measure)] space-y-2">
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
        </div>
      </section>
    </div>
  );
}
