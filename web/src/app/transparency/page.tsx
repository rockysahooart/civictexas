import type { Metadata } from "next";
import Link from "next/link";
import { SheetDisclosure } from "@/components/sheet";
import { BRAND, OFFICIAL_SITE, TRANSPARENCY } from "@/config/brand";
import { COVERAGE } from "@/config/coverage";
import { formatDateTime, staleAfterHours } from "@/lib/format";
import { getFreshness, getSessions, type Freshness, type Session } from "@/lib/bills";
import { parseUpstreamCursor, recordFreshness, sessionUpdateState } from "@/lib/freshness";
import { PageHeader } from "@/components/admin/page-header";
import { OpenOnHash } from "@/components/admin/open-on-hash";
import { More } from "@/components/more";

export const metadata: Metadata = {
  title: TRANSPARENCY.label,
  description: `Where ${BRAND.name}'s legislative records come from, how often they are updated, how statuses and votes are presented, and how to report an error.`,
};

export const dynamic = "force-dynamic";

const SECTIONS = [
  { id: "independence", label: "Independence and neutrality" },
  { id: "sources", label: "Sources" },
  { id: "coverage", label: "Coverage" },
  { id: "sync", label: "Updates and freshness" },
  { id: "status", label: "How status is described" },
  { id: "votes", label: "Voting records" },
  { id: "figures", label: "Seat and vote figures" },
  { id: "help-mode", label: "Help Mode" },
  { id: "summaries", label: "Plain-language summaries" },
  { id: "accuracy", label: "Accuracy and review" },
  { id: "corrections", label: "Reporting errors and corrections" },
  { id: "personalization", label: "How For you works" },
  { id: "privacy", label: "Privacy" },
  { id: "disclaimer", label: "Legal disclaimer" },
];

/**
 * One section: its heading and the essential first paragraph or items in view, the rest after "Read more" as a
 * continuation (`more`). Fourteen sections are opened by space alone, so the page keeps to five quiet dividers.
 * A link to a section (#votes) opens its rest (OpenOnHash).
 */
function Section({ id, children, more }: { id: string; children: React.ReactNode; more?: React.ReactNode }) {
  const label = SECTIONS.find((s) => s.id === id)!.label;
  return (
    <section className="scroll-mt-24 space-y-3 [&>:is(p,ul,ol,dl,details,div:not(.overflow-x-auto))]:max-w-[var(--measure)]" aria-labelledby={id}>
      <h2 id={id} className="section-head section-head--plain type-section scroll-mt-24">
        {label}
      </h2>
      {children}
      {more && <More label="Read more">{more}</More>}
    </section>
  );
}

function Contents() {
  return (
    <ol className="mt-1 grid gap-x-6 text-body sm:grid-cols-2 lg:grid-cols-1">
      {SECTIONS.map((s) => (
        <li key={s.id}>
          <a href={`#${s.id}`} className="link inline-flex min-h-11 items-center lg:min-h-9">
            {s.label}
          </a>
        </li>
      ))}
    </ol>
  );
}

async function loadSyncStatus(): Promise<{ sessions: Session[]; freshness: Freshness[] } | null> {
  try {
    const [sessions, freshness] = await Promise.all([getSessions(), getFreshness()]);
    return { sessions, freshness };
  } catch {
    // The rest of this page is static; without the database it simply omits live status.
    return null;
  }
}

/**
 * Live synchronization status, per session: our last successful check, and the time
 * of the Legislature's latest published change at that check. When our check is recent
 * but the Legislature's change is old, records are current; the source is quiet.
 */
function SyncStatus({ data }: { data: Awaited<ReturnType<typeof loadSyncStatus>> }) {
  if (!data) return <p className="text-body text-ink-muted">Live update status is unavailable right now.</p>;
  return (
    <dl className="divide-y divide-rule border-y border-rule text-body">
      {data.sessions.map((s) => {
        const f = data.freshness.find((x) => x.session_id === s.id);
        const { stale, final } = recordFreshness({
          billSyncedAt: null,
          sessionCheckedAt: f?.last_successful_at ?? null,
          sessionEndDate: s.end_date,
        });
        const upstream = parseUpstreamCursor(f?.upstream_cursor ?? null);
        const state = sessionUpdateState({
          checkedAt: f?.last_successful_at ?? null,
          upstreamCursor: f?.upstream_cursor ?? null,
          sessionEndDate: s.end_date,
        });
        return (
          <div key={s.id} className="grid gap-x-4 gap-y-1 py-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <dt className="font-medium">{s.name}</dt>
            <dd className="space-y-0.5">
              <p>
                Last checked:{" "}
                <span className="meta">{f?.last_successful_at ? formatDateTime(f.last_successful_at) : "not yet"}</span>
                {final && <span className="text-ink-muted"> (session ended; records are final)</span>}
                {stale && <span className="font-medium text-warning-ink"> (our check is delayed; a catch-up check is scheduled)</span>}
              </p>
              {upstream && (
                <p className="text-ink-muted">
                  Latest change published by the Legislature at that check:{" "}
                  <span className="meta">{formatDateTime(upstream)}</span>
                </p>
              )}
              {state === "quiet" && (
                <p className="text-ink-muted">
                  Records are up to date: the Legislature has published no changes since then.
                </p>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export default async function TransparencyPage() {
  const staleHours = staleAfterHours();
  const syncStatus = await loadSyncStatus();
  return (
    <article className="space-y-12">
      <OpenOnHash />
      <PageHeader
        title={TRANSPARENCY.label}
        lead={<p>Where our records come from, how current they are, how we present them and what they don&apos;t include.</p>}
      />

      <div className="grid-page gap-y-12">
      {/* Phones and tablets: the contents are one step away, so the first section starts in the first screen: a row
          that stays under the masthead and opens them in a bottom sheet, from anywhere on the page (without script,
          a disclosure). Desktop: the contents stay beside the sections, sticky. */}
      <nav aria-label="On this page" className="transparency-contents col-span-full lg:hidden">
        <SheetDisclosure
          title="On this page"
          closeLabel="Close"
          triggerClassName="contents-row"
          detailsClassName="disclosure"
          testId="transparency-contents"
          trigger={
            <>
              <span>On this page <span className="text-ink-muted">({SECTIONS.length} sections)</span></span>
              <span className="link" aria-hidden="true">Contents</span>
            </>
          }
        >
          <Contents />
        </SheetDisclosure>
      </nav>
      <nav aria-labelledby="contents" className="hidden border-t border-rule pt-3 lg:col-span-3 lg:block lg:self-start lg:sticky lg:top-[calc(var(--masthead-h)+1.5rem)]">
        <h2 id="contents" className="text-body text-ink-muted">
          On this page
        </h2>
        <Contents />
      </nav>

      {/* From 1920 the sections are set in newspaper columns, each exactly one reading width of the 12-column grid
          (2 columns of 4, then 3 of 3, then 4 of 2), so a section's rule and its text share both edges. */}
      <div className="col-span-full flex flex-col gap-12 lg:col-span-8 lg:col-start-5 3xl:block 3xl:columns-2 3xl:gap-x-[var(--grid-gap)] 3xl:[&>*]:mb-12 3xl:[&>*]:break-inside-avoid min-[130rem]:col-span-9 min-[130rem]:col-start-4 min-[130rem]:columns-3 min-[175rem]:col-span-8 min-[175rem]:col-start-5 min-[175rem]:columns-4">
      <Section id="independence" more={<>
        <p>
          We do not endorse or oppose legislation, parties or legislators. Records are presented in the order and wording
          the official sources use. We don&apos;t rank bills by importance, predict outcomes or describe anyone&apos;s
          motives.
        </p>
      </>}>
        <p>
          {BRAND.name} is an independent, nonpartisan project. It isn&apos;t affiliated with the State of
          Texas, the Texas Legislature, the Texas Legislative Council, any government agency or any political party, and
          it does not use official seals or state branding. It receives no funding from campaigns, parties or advocacy
          groups.
        </p></Section>

      <Section id="sources" more={<>
        <p>
          House floor vote totals and each member&apos;s House vote come from the official{" "}
          <a href="https://journals.house.texas.gov/" className="link">
            House Journal
          </a>
          , matched to the record votes in each bill&apos;s history by record number.
        </p>
        <p>
          Supplementary source: Each member&apos;s party and district come from{" "}
          <a href="https://openstates.org/" className="link">
            Open States
          </a>
          , which compiles them from public records. They are not part of the official bill record, they are labeled
          wherever they appear, and they are shown only for the Legislature in which the member held that seat. Where Open
          States and the official record disagree, the official record wins.
        </p>
        <p>
          The Council states that it makes no representation as to the completeness, timeliness or accuracy of its data
          files. Every bill page links to its official page so you can confirm important details.
        </p>
      </>}>
        <p>
          Bills, their history, text, authors, sponsors, committee actions and fiscal notes come from the{" "}
          <a href="https://capitol.texas.gov/billlookup/filedownloads.aspx" className="link">
            Texas Legislative Council&apos;s published data files
          </a>
          , the same records behind{" "}
          <a href={OFFICIAL_SITE.url} className="link">
            {OFFICIAL_SITE.name}
          </a>
          . These official files are our source of truth. We use them rather than copying the Legislature&apos;s web
          pages, as the Council asks automated users to do.
        </p></Section>

      <Section id="coverage" more={<>
        <ul className="ml-5 list-disc space-y-2">
          <li>
            Member records (party and district) are available for the 89th Legislature. Members of the 90th Legislature
            are added after they take office in January 2027.
          </li>
          <li>
            Bill analyses are linked rather than reproduced. Very long bill versions are shown in part, with a link to the
            full official text.
          </li>
          <li>District maps and committee membership are not included.</li>
        </ul>
      </>}>
        {/* Older links pointed to #limits. */}
        <span id="limits" className="block scroll-mt-24" aria-hidden="true" />
        <ul className="ml-5 list-disc space-y-2">
          <li>{COVERAGE.sessions}</li>
          <li>Earlier Legislatures are not included. A bill you can&apos;t find here may still exist on the official site.</li>
        </ul></Section>

      <Section id="sync" more={<>
        <ul className="ml-5 list-disc space-y-2">
          <li>
            A separate monitor looks at these checks twice an hour. If a scheduled check is missed, it starts a catch-up
            check automatically, and if no check has succeeded for {staleHours} hours the maintainer is alerted. Checks
            are resumable and safe to repeat: an interrupted check continues where it stopped, and two checks never run
            at the same time.
          </li>
          <li>
            A record that looks old is not always out of date. When our check is recent but the Legislature hasn&apos;t
            published changes, the record is current. The status above shows both times so the two can be told apart.
          </li>
          <li>
            Each bill page shows when the official source last changed the record and when we last checked it. If a record
            hasn&apos;t been checked for more than {staleHours} hours, the page and any summary on it say so. Records from
            sessions that ended more than {COVERAGE.finalAfterDays} days ago are final and are not marked out of date.
          </li>
          <li>Summaries are never regenerated automatically when records update; a new summary is written only when the person who runs {BRAND.name} starts one, and is published only after it passes the checks and is approved.</li>
          <li>
            Every version of a bill&apos;s text (introduced, committee report, engrossed, enrolled) is kept. If the
            official text of a version changes, the earlier copy is preserved and the page says the text has changed.
          </li>
          <li>
            Sometimes the Legislature publishes a version only as a PDF, with a web page that just says the text isn&apos;t
            available. Then the text is read from the official PDF and shown only if it names the bill and contains its
            enacting or resolving clause; the page labels it as read from the PDF. If the PDF can&apos;t be read reliably,
            the official PDF itself is shown. Web text replaces either one once the Legislature publishes it.
          </li>
          <li>House record votes appear once the House publishes that day&apos;s final journal.</li>
        </ul>
      </>}>
        <SyncStatus data={syncStatus} />
        <ul className="ml-5 list-disc space-y-2">
          <li>
            Records are checked against the official files {COVERAGE.frequency}. Only bills the Council lists as recently
            changed are downloaded again. The Council generally refreshes its files once a day, so this site is{" "}
            not real time.
          </li>
        </ul></Section>

      <Section id="status" more={<>
        <p>
          Proposed is never described as law. A bill becomes law only after it passes both chambers in
          the same form and the Governor signs it or lets it become law without a signature. Proposed constitutional
          amendments also need voter approval. When a regular session ends, bills that hadn&apos;t passed both chambers
          are shown as not passed.
        </p>
        <p>
          Effective dates are never calculated. We show the effective date only as the official history
          records it, such as &ldquo;Effective on 9/1/25&rdquo; or &ldquo;Effective immediately&rdquo;. When the history
          says &ldquo;See remarks for effective date&rdquo;, the date varies by section or depends on a condition, and the
          page says to read the enrolled text. When no date is recorded, the page says so.
        </p>
      </>}>
        <p>
          A bill&apos;s status comes only from the actions in its official history, using fixed rules published with our{" "}
          <a href={BRAND.repositoryUrl} className="link">
            source code
          </a>
          . For example, a bill is shown as having passed both chambers only when the second chamber passes it without
          changes, or when both chambers agree on the same text. If no rule applies, the status is shown as unknown rather
          than guessed.
        </p></Section>

      <Section id="votes" more={<>
        <ul className="ml-5 list-disc space-y-2">
          <li>
            Senate member votes are not included. The official{" "}
            <a href="https://journals.senate.texas.gov/" className="link">
              Senate Journal
            </a>{" "}
            is the record.
          </li>
          <li>
            Many votes are taken by voice, with no individual record. A bill with no record vote isn&apos;t missing
            information.
          </li>
          <li>The result shown is the official wording. We never decide from the counts whether something passed.</li>
        </ul>
      </>}>
        <ul className="ml-5 list-disc space-y-2">
          <li>Committee votes are shown as totals. Committee members&apos; individual votes are not included.</li>
          <li>
            House record votes show totals and each member&apos;s vote from the House Journal, with names as the journal
            prints them. A member list is shown only when it adds up to the journal&apos;s totals; otherwise only the
            totals appear.
          </li>
        </ul></Section>

      <Section id="figures" more={<>
        <ul className="ml-5 list-disc space-y-2">
          <li>
            A missing record is never shown as a vote, an absence or a vacancy. Seats we have no member record for are
            marked as having no record.
          </li>
          <li>
            Party and vote use separate colors. Vote categories also have their own patterns, and party is always named in the
            key, the seat details and the member list, so no figure depends on color alone. Each figure states its numbers in words and lists its sources.
          </li>
          <li>
            A line for the votes needed appears only where the Texas Legislative Council&apos;s guide gives the rule and
            the record shows it applies: a simple majority to pass a bill, and four-fifths to suspend the three-day rule.
            For joint resolutions and amendments the rule depends on facts the record doesn&apos;t include, so it is
            explained in words.
          </li>
        </ul>
      </>}>
        <ul className="ml-5 list-disc space-y-2">
          <li>
            Each mark is one member. Semicircles are a conceptual arrangement grouped by party and then district, not the
            chamber&apos;s seating chart.
          </li>
        </ul></Section>

      <Section id="help-mode" more={<>
        <ul className="ml-5 list-disc space-y-2">
          <li>
            Explanations are written by people from the Texas Legislative Council&apos;s{" "}
            <a href="https://tlc.texas.gov/docs/legref/glossary.pdf" className="link">
              Glossary of Legislative Terms
            </a>{" "}
            and{" "}
            <a href="https://tlc.texas.gov/docs/legref/legislativeprocess.pdf" className="link">
              The Legislative Process in Texas
            </a>
            . Each note shows its source and the date it was last reviewed.
          </li>
          <li>Help Mode never predicts whether a bill will pass and never treats passage as enactment.</li>
          <li>Notes sit beside the official text. They never replace or reword it.</li>
          <li>Essential facts and limitations are always shown, with Help Mode on or off.</li>
        </ul>
      </>}>
        <p>
          Help Mode adds definitions, reading guides and status explanations next to the records. Turn it on or off with
          the Help Mode button at the top of every page. Your choice is remembered on this device, and switching never
          reloads the page or changes your search.
        </p></Section>

      <Section id="summaries" more={<>
        <p>How a summary is made:</p>
        <ol className="ml-5 list-decimal space-y-2">
          <li>
            Drafting: A large language model, Anthropic&apos;s Claude, writes a draft from one official
            version of the bill as published by the Texas Legislative Council (its web text, or text read from the
            official PDF when that is all that was published), its record details (caption, session, status), the code
            sections the text says it amends or repeals, and the official fiscal note when there is one. It is told to use
            nothing else, to treat the bill text as a document rather than instructions, to keep exceptions and conditions,
            and to say what the text leaves unclear.
          </li>
          <li>
            Automated checks: Every statement must cite the bill section it comes from with an exact
            quote. Software checks each quote against the official text and rejects the draft if any quote doesn&apos;t
            match, if it cites a section the bill doesn&apos;t have, if it presents a proposal as law, or if it takes a
            side. It also rejects a draft that says a bill applies to people by income, sex, gender, sexual orientation,
            race or immigration status unless a quoted passage of the bill names that. Wording that labels people by a
            circumstance, such as &ldquo;the homeless&rdquo; or &ldquo;inmates&rdquo;, is rejected or marked for the
            reviewer.
          </li>
          <li>
            Approval: Drafts that fail any check are never shown. Drafts that pass are published only
            when the person who runs {BRAND.name} approves them. The first summaries were also compared, statement by
            statement, with the official text before approval, with help from an AI tool. Most summaries on the site,
            including all published on December 5 and 6, 2026, were approved after passing the automated checks,
            without that statement-by-statement reading. Neither is a legal review: no lawyer or legislative staff
            member checks the summaries.
          </li>
          <li>
            Withdrawal: When the official text of that version changes, its summary is withdrawn
            automatically until a new one passes the checks and is approved.
          </li>
        </ol>
        <p>What to keep in mind:</p>
        <ul className="ml-5 list-disc space-y-2">
          <li>
            Each summary keeps the bill&apos;s official identifier, short title and code citations as written, and names
            the bill sections behind each statement.
          </li>
          <li>
            &ldquo;Who it&rsquo;s relevant to&rdquo; describes possible relevance, not whether the law applies to you. Each
            group is marked as stated in the bill or inferred from it. Nothing here is legal advice.
          </li>
          <li>
            Summaries never predict whether a bill will pass. Status always comes from the official record, not from the
            summary.
          </li>
          <li>
            Summaries exist only for some recently filed bills, and none are written automatically on a schedule. A bill
            without one shows its caption and official text instead.
          </li>
          <li>
            Summaries put people first: &ldquo;people experiencing homelessness&rdquo;, &ldquo;people with
            disabilities&rdquo;, &ldquo;people in prison&rdquo;. Quotes keep the law&apos;s own words, even where a
            statute uses older terms, and contested terms such as &ldquo;unborn child&rdquo; appear only in quotes. On
            December 10, 2026, 31 published summaries were reworded to this standard without changing their quotes,
            citations or the groups they name.
          </li>
          <li>If a summary is wrong, please report it from the bill page.</li>
        </ul>
      </>}>
        <p>
          Plain-language summaries are drafted with AI. They appear on some bills under &ldquo;What it
          would do&rdquo; and &ldquo;Who it&rsquo;s relevant to&rdquo;, with one line naming the version of the bill they
          describe and when they were published, and a link to this page. This page is where their use of AI, checks,
          review and limits are described. Everything else on the site is unchanged: status labels come from fixed rules, Help
          Mode notes are written by people, and bill text is the official text.
        </p>
        <p>
          Summaries can still be wrong or leave something out. The automated checks confirm that every quote is in the
          bill, not that each statement is a fair reading of it. The official text is always the authority, and the
          quotes behind each summary are listed under it so you can check them.
        </p></Section>

      <Section id="accuracy" more={<>
        <ul className="ml-5 list-disc space-y-2">
          <li>
            Vote totals are shown member by member only when the member list adds up to the official totals.
          </li>
          <li>
            Automated tests check the status rules, vote classifications and figures against real records on every
            proposed change to the site.
          </li>
        </ul>
      </>}>
        <ul className="ml-5 list-disc space-y-2">
          <li>
            Each official record is checked when it is downloaded. Records that can&apos;t be read correctly are rejected
            rather than stored.
          </li>
          <li>
            Mistakes are still possible, in the official data or in our processing. For anything with legal or financial
            consequences, rely on the official record.
          </li>
        </ul></Section>

      <Section id="corrections" more={<>
        <p>
          For problems that aren&apos;t about one bill, open an issue in the{" "}
          <a href={BRAND.issuesUrl} className="link">
            public issue tracker
          </a>
          .
        </p>
        <p>
          If an error comes from our processing, we correct it at the source so every affected page is fixed. If it comes
          from the official data, the record here changes when the official record changes. We never edit official text
          or official actions.
        </p>
      </>}>
        <p>
          Every bill page has a &ldquo;Report a mistake&rdquo; form at the bottom. No account is
          needed. Reports are stored privately for review; we don&apos;t publish a response time.
        </p></Section>

      <Section id="personalization" more={<>
        <ul className="ml-5 list-disc space-y-2">
          <li>
            A bill is shown to you when its reviewed summary classifies an impact on a group you chose, or names a
            group you chose (for example &ldquo;tenants&rdquo; for someone who rents) with a cited effect. Each bill
            says which, in the summary&apos;s words. An occupation includes its field: a bill that names hospitals is
            shown to a nurse, and says it named hospitals rather than nurses.
          </li>
          <li>
            Impacts are marked &ldquo;direct&rdquo;, &ldquo;conditional&rdquo; (with the condition) or{" "}
            &ldquo;indirect&rdquo;, and summaries written since December 2026 also say how an impact would reach
            people: rights and duties, household costs, work and business operations, wider economic effects, or the
            community. Wider economic effects are described as possibilities the text supports, never as outcomes.
          </li>
          <li>
            Official subjects, keywords and anything about you never place a bill in For you. Bills filed under a
            related subject whose analysis isn&apos;t complete are listed separately as{" "}
            &ldquo;related, not yet analyzed&rdquo;, and counted on{" "}
            <Link href="/awaiting-impact-analysis" className="link">
              Bills not yet analyzed
            </Link>
            . A missing bill is never evidence that nothing is relevant to you.
          </li>
          <li>
            &ldquo;What&apos;s happening in Texas&rdquo; is the same for everyone. It is chosen by how many groups the
            reviewed analysis says a bill is relevant to, one part of life at a time, never by party, sponsor or
            popularity.
          </li>
          <li>
            Automated checks verify every summary&apos;s structure and citations before it can be published; a person
            then approves it. The checks are not a human reading of the bill.
          </li>
          <li>
            Nothing is chosen when you arrive. Your choices last only as long as the page unless you tick
            &ldquo;Remember on this device&rdquo;; then they, and the date of your last visit, are kept in this browser
            only. They aren&apos;t sent to us, put in the page address, a cookie, analytics or a log. The bills they are compared with are the same for every visitor, fetched with no
            parameters.
          </li>
          <li>
            Identity &amp; community lists laws that address race and ethnicity, sex, gender identity, and religion or
            belief. It doesn&apos;t ask which is yours, and &ldquo;Prefer not to say&rdquo; chooses nothing. A bill
            appears there only when its reviewed summary classifies an impact on that group and quotes the bill
            naming it, never from a keyword, an official subject or an assumption about who you are. These choices are
            kept in this browser only if you also tick &ldquo;Remember these too&rdquo;; otherwise they end with the
            page, even when your other choices are remembered.
          </li>
        </ul>
      </>}>
        <p>
          For you is built from the same public record as every other page. A bill appears there only when its reviewed summary of the current text gives a plain-language summary, names at least one group
          it affects and how, cites the bill text for that, and the record gives its current status. Headlines are
          taken from that summary&apos;s own first sentences, with the bill number moved to the end.
        </p></Section>

      <Section id="privacy" more={<>
        <ul className="ml-5 list-disc space-y-2">
          <li>
            One cookie remembers whether Help Mode is on. Another notes that you have seen the opening animation, so it
            plays only on the first page you open; it is deleted when you close the browser. Your last bill search is
            kept in this browser tab so the &ldquo;Back to results&rdquo; link works; it is cleared when the tab closes.
          </li>
          <li>
            When you send a report, we store what you wrote and a code derived from your network address that changes
            every day. It is used only to limit abuse; your address itself is not stored.
          </li>
          <li>
            The groups you choose under &ldquo;Find bills by who they&rsquo;re relevant to&rdquo;, and what you choose on For
            you, are matched in your browser. Your For you choices are kept in this browser only, and only if you
            tick &ldquo;Remember on this device&rdquo;. Neither is added to the page address or sent to us; the bills they
            are matched against are the same for every visitor.
          </li>
          <li>Fonts are served from this site. Pages make no requests to other companies from your browser.</li>
          <li>Like any website, our hosting provider processes requests in order to deliver pages.</li>
        </ul>
      </>}>
        <ul className="ml-5 list-disc space-y-2">
          <li>No account is needed, and there are no advertising, analytics or tracking scripts.</li>
        </ul></Section>

      <Section id="disclaimer">
        <p>
          The information on this site is for general understanding and is not legal advice. It may be incomplete or out
          of date. The official records of the Texas Legislature are the authority; for decisions with legal or financial
          consequences, consult them or a qualified professional.
        </p>
        <p>
          Read more <Link href="/about" className="link">about {BRAND.name}</Link>.
        </p>
      </Section>
      </div>
      </div>
    </article>
  );
}
