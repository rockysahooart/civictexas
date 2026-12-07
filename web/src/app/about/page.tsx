import type { Metadata } from "next";
import Link from "next/link";
import { BRAND, CREDIT, OFFICIAL_SITE, TRANSPARENCY } from "@/config/brand";
import { COVERAGE } from "@/config/coverage";
import { PageHeader } from "@/components/admin/page-header";

export const metadata: Metadata = {
  title: "About",
  description: `What ${BRAND.name} is, what it offers and how it stays independent.`,
};

export default function AboutPage() {
  return (
    <article className="space-y-12">
      <PageHeader
        title="About"
        lead={
          <p>
            {BRAND.name} explains bills in the Texas Legislature in plain language and shows which ones could affect you.
            It’s independent and nonpartisan, and every fact comes from the official record. It was designed and built by{" "}
            <a href={CREDIT.url} className="link">
              {CREDIT.name}
            </a>
            .
          </p>
        }
      />

      <div className="grid gap-12 lg:grid-cols-2 lg:gap-x-[var(--grid-gap)]">
      <section className="space-y-3 [&>:is(p,ul,ol,dl,div:not(.overflow-x-auto))]:max-w-[var(--measure)]" aria-labelledby="purpose">
        <h2 id="purpose" className="section-head type-section">
          Why it exists
        </h2>
        <p>
          Laws passed in Austin affect schools, taxes, health care, roads and much more, but the official records are
          hard to follow. This site puts them in one place you can read: what was filed, what changed, what became law
          and when it takes effect. You don&apos;t need to know how the Legislature works.
        </p>
        <ul className="ml-5 list-disc space-y-1">
          <li>Every fact links to the official record.</li>
          <li>Help Mode explains legislative terms and how to read a bill.</li>
          <li>Pages are written plainly and built to meet the WCAG 2.2 AA accessibility standard.</li>
          <li>We don&apos;t support or oppose any bill, party or legislator.</li>
        </ul>
      </section>

      <section className="space-y-3 [&>:is(p,ul,ol,dl,div:not(.overflow-x-auto))]:max-w-[var(--measure)]" aria-labelledby="offers">
        <h2 id="offers" className="section-head type-section">
          What you can do here
        </h2>
        <ul className="ml-5 list-disc space-y-1">
          <li>Choose what applies to your life and work, and see the bills that could affect you.</li>
          <li>Search bills by number, keyword, subject, chamber, session or status.</li>
          <li>Follow each bill&apos;s official history, from filing to the Governor&apos;s action.</li>
          <li>Read every version of a bill&apos;s text, with additions and removals marked.</li>
          <li>See committee vote totals and, for the House, how each member voted on record votes.</li>
          <li>See whether a bill became law and the effective date the official history records.</li>
          <li>See each chamber&apos;s party composition.</li>
          <li>Report a problem with any bill record, without an account.</li>
        </ul>
        <p>
          {COVERAGE.sessions} There are no accounts, email alerts or comments. Plain-language summaries exist only for some
          recently filed bills (<Link href={`${TRANSPARENCY.path}#summaries`} className="link">how summaries are made</Link>). <Link href={`${TRANSPARENCY.path}#coverage`} className="link">See full coverage</Link>.
        </p>
      </section>

      <section className="space-y-3 [&>:is(p,ul,ol,dl,div:not(.overflow-x-auto))]:max-w-[var(--measure)]" aria-labelledby="independence">
        <h2 id="independence" className="section-head type-section">
          Independence
        </h2>
        <p>
          {BRAND.name} isn&apos;t part of the State of Texas, the Texas Legislature, the Texas
          Legislative Council, any government agency or any political party. We don&apos;t use official seals or state
          branding. The official source of record is{" "}
          <a href={OFFICIAL_SITE.url} className="link">
            {OFFICIAL_SITE.name}
          </a>
          . Nothing here is legal advice.
        </p>
        <p>
          Read how records are sourced, updated and checked in{" "}
          <Link href={TRANSPARENCY.path} className="link">
            {TRANSPARENCY.label}
          </Link>
          . The site&apos;s{" "}
          <a href={BRAND.repositoryUrl} className="link">
            source code
          </a>{" "}
          is public.
        </p>
      </section>

      <section className="space-y-3 [&>:is(p,ul,ol,dl,div:not(.overflow-x-auto))]:max-w-[var(--measure)]" aria-labelledby="credits">
        <h2 id="credits" className="section-head type-section">
          Credits
        </h2>
        <p>
          <a href={CREDIT.url} className="link">
            {CREDIT.name}
          </a>
          . {CREDIT.roles} of {BRAND.name}.
        </p>
        <p className="text-sm text-ink-muted">
          Legislative records from the Texas Legislative Council and{" "}
          <a href={OFFICIAL_SITE.url} className="link">
            {OFFICIAL_SITE.name}
          </a>
          . Type set in Inter and Source Serif 4, both under the SIL Open Font License.
        </p>
      </section>
      </div>
    </article>
  );
}
