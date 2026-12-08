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
            {BRAND.name} explains bills in the Texas Legislature in plain language and shows which ones are relevant to you.
            It’s independent and nonpartisan, and every fact comes from the official record. It was designed and built by{" "}
            <a href={CREDIT.url} className="link">
              {CREDIT.name}
            </a>
            .
          </p>
        }
      />

      <div className="measure-grid">
      <section className="space-y-3 [&>:is(p,ul,ol,dl,div:not(.overflow-x-auto))]:max-w-[var(--measure)]" aria-labelledby="how">
        <h2 id="how" className="section-head type-section">
          How it works
        </h2>
        <ul className="ml-5 list-disc space-y-1">
          <li>On For you, choose what applies to you and see the bills relevant to you.</li>
          <li>Each bill page explains the bill plainly and links to its official record.</li>
          <li>Help Mode explains legislative terms where they appear.</li>
          <li>Pages meet the WCAG 2.2 AA accessibility standard.</li>
        </ul>
        <p>
          {COVERAGE.sessions} Some have a plain-language summary so far (
          <Link href={`${TRANSPARENCY.path}#summaries`} className="link">
            how summaries are made
          </Link>
          ).
        </p>
      </section>

      <section className="space-y-3 [&>:is(p,ul,ol,dl,div:not(.overflow-x-auto))]:max-w-[var(--measure)]" aria-labelledby="independence">
        <h2 id="independence" className="section-head type-section">
          Independence
        </h2>
        <p>
          {BRAND.name} isn&apos;t part of the State of Texas, the Legislature or any political party, and it doesn&apos;t
          support or oppose any bill. The official record is on{" "}
          <a href={OFFICIAL_SITE.url} className="link">
            {OFFICIAL_SITE.name}
          </a>
          . Nothing here is legal advice.
        </p>
        <p>
          <Link href={TRANSPARENCY.path} className="link">
            {TRANSPARENCY.label}
          </Link>{" "}
          explains where each record comes from and how it is checked. The{" "}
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
        <p className="text-body text-ink-muted">
          Legislative records from the Texas Legislative Council and{" "}
          <a href={OFFICIAL_SITE.url} className="link">
            {OFFICIAL_SITE.name}
          </a>
          . Type set in Inter and Source Serif 4 (SIL Open Font License); page titles use your device&apos;s Helvetica.
        </p>
      </section>
      </div>
    </article>
  );
}
