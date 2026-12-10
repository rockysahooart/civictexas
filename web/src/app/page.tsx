import Link from "next/link";
import { Discovery } from "@/components/edition/discovery";
import { PersonalLater } from "@/components/edition/personal-edition";
import { PublicEdition, TakingEffectSection } from "@/components/edition/public-edition";
import { FrontIntro } from "@/components/edition/front-intro";
import { FrontStages } from "@/components/edition/front-stage";
import { DataUnavailable } from "@/components/notices";
import { DataUnavailableError } from "@/lib/db";
import { getEdition, getLawsTakingEffect } from "@/lib/impact/server";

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
      {/* Three stages in one place (front-stage.tsx): the introduction (date, filing cabinet, headline, caption and
          action), then the five categories, then the bills of what was chosen beside or under them. */}
      <FrontStages>
        <FrontIntro
          dateline={texasDateline()}
          phrases={HEADLINES}
          still={1}
          caption="Plain-language summaries of Texas bills, checked against each bill’s text. Nothing you choose leaves this browser."
        />
        {data && <Discovery held={data.edition.total} analyzed={data.edition.bills.length} />}
        {data && <PersonalLater />}
      </FrontStages>

      {!data ? (
        <DataUnavailable />
      ) : (
        <>
          {/* The shared edition follows, the same for every reader. */}
          <PublicEdition bills={data.edition.bills} />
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
