import type { Metadata } from "next";

export const metadata: Metadata = { title: "Methodology" };

export default function MethodologyPage() {
  return (
    <article className="max-w-3xl space-y-10">
      <header className="space-y-3">
        <h1 className="text-3xl sm:text-4xl">Methodology</h1>
        <p className="text-xl text-ink-muted">Where our data comes from, how we process it and what its limits are.</p>
      </header>

      <section className="space-y-3" aria-labelledby="sources">
        <h2 id="sources" className="border-b-2 border-ink pb-1 text-2xl">
          Data sources
        </h2>
        <p>
          All legislative records on this site come from the{" "}
          <a href="https://capitol.texas.gov/billlookup/filedownloads.aspx" className="link">
            Texas Legislative Council&apos;s bulk downloads
          </a>{" "}
          (ftp.legis.state.tx.us), the same data behind{" "}
          <a href="https://capitol.texas.gov/" className="link">
            Texas Legislature Online
          </a>
          . These official files are our source of truth. We use them instead of scraping the Legislature&apos;s website,
          as the Council asks automated users to do.
        </p>
        <p>
          Floor vote counts and each member&apos;s House vote come from the official{" "}
          <a href="https://journals.house.texas.gov/" className="link">
            House Journal
          </a>
          , matched to the record votes in the bill history by record number. Two details the bulk files don&apos;t
          include come from{" "}
          <a href="https://openstates.org/" className="link">
            Open States
          </a>
          , which compiles them from public records: each member&apos;s party and district. This is labeled wherever it
          appears, and is shown only for the Legislature in which the member held that seat. Where Open States disagrees
          with the official record, the official record wins.
        </p>
        <p>
          The Council states that it makes no representation as to the completeness, timeliness or accuracy of the bulk
          data. Always confirm important details against the official bill page linked on each record.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="sync">
        <h2 id="sync" className="border-b-2 border-ink pb-1 text-2xl">
          How records are updated
        </h2>
        <ul className="ml-5 list-disc space-y-2">
          <li>
            A scheduled job downloads each bill&apos;s official history record, checks that it is well formed, and
            stores it. Requests are spaced out and retried politely when the source is busy.
          </li>
          <li>
            The job uses the Council&apos;s list of recently changed bills, so it only re-downloads what changed. The
            Council&apos;s files themselves are generally refreshed once a day.
          </li>
          <li>
            Each bill shows when it was <strong>last synchronized</strong> and when the source last changed it. If a
            record hasn&apos;t been checked recently, the page says so. This site is <strong>not real-time</strong>.
          </li>
          <li>
            Every version of a bill&apos;s text (introduced, committee report, engrossed, enrolled) is kept. If the
            official text of a version changes, the earlier copy is preserved rather than overwritten.
          </li>
        </ul>
      </section>

      <section className="space-y-3" aria-labelledby="status">
        <h2 id="status" className="border-b-2 border-ink pb-1 text-2xl">
          How we describe a bill&apos;s status
        </h2>
        <p>
          A bill&apos;s status is derived only from the actions in its official history, using fixed rules that are
          published with our source code. For example, a bill is shown as having passed both chambers only when the
          second chamber passes it without changes, or when both chambers agree on the same text. If no rule applies,
          the status is shown as unknown rather than guessed.
        </p>
        <p>
          Proposed legislation is never described as law. A bill becomes law only after it passes both chambers in the
          same form and is signed by the Governor, or becomes law without a signature. Proposed constitutional
          amendments also need voter approval. When a regular session ends, bills that hadn&apos;t passed both chambers
          are shown as not passed.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="summaries">
        <h2 id="summaries" className="border-b-2 border-ink pb-1 text-2xl">
          Plain-language summaries
        </h2>
        <p>
          Summaries are not published yet. When they are, they will follow these rules:
        </p>
        <ul className="ml-5 list-disc space-y-2">
          <li>Each summary is written from the text of one specific official version of the bill, never from the title alone.</li>
          <li>
            Every statement cites the bill section it comes from, and the cited wording is automatically checked against
            the official text.
          </li>
          <li>
            Statements of fact are kept apart from inferred effects, which are labeled as inferences. Summaries never
            guess at motives or recommend supporting or opposing a bill.
          </li>
          <li>
            Each summary records the bill version, AI model and date it was generated from. When the bill text changes,
            older summaries are withdrawn and regenerated.
          </li>
          <li>
            A person reviews each summary against the official text before it is published. Readers can report a
            problem with any summary, no account needed.
          </li>
          <li>Summaries are clearly labeled as AI-generated. They can contain errors, and the official text is the authority.</li>
        </ul>
      </section>

      <section className="space-y-3" aria-labelledby="help-mode">
        <h2 id="help-mode" className="border-b-2 border-ink pb-1 text-2xl">
          Help Mode
        </h2>
        <p>
          Help Mode adds reference notes, definitions and reading guides next to records. Turn it on or off with the
          Help Mode button at the top of every page; your choice is saved in a cookie on this device, and switching never
          reloads the page or changes your search.
        </p>
        <ul className="ml-5 list-disc space-y-2">
          <li>
            Every explanation comes from one reviewed list, written from the Texas Legislative Council&apos;s{" "}
            <a href="https://tlc.texas.gov/docs/legref/glossary.pdf" className="link">
              Glossary of Legislative Terms
            </a>{" "}
            and{" "}
            <a href="https://tlc.texas.gov/docs/legref/legislativeprocess.pdf" className="link">
              The Legislative Process in Texas
            </a>
            . Each note shows its source and the date it was last reviewed.
          </li>
          <li>
            Status guidance is derived from the official actions only. It never predicts whether a bill will pass, and
            it never treats passage as enactment.
          </li>
          <li>Help Mode uses no AI. Notes sit beside the official text and never replace or reword it.</li>
        </ul>
      </section>

      <section className="space-y-3" aria-labelledby="figures">
        <h2 id="figures" className="border-b-2 border-ink pb-1 text-2xl">
          Seat and vote figures
        </h2>
        <ul className="ml-5 list-disc space-y-2">
          <li>
            Each mark is one member. Semicircles are a conceptual arrangement grouped by party and then district, not the
            chamber&apos;s seating chart.
          </li>
          <li>
            A record vote is drawn seat by seat only when the House Journal&apos;s member list adds up to its totals.
            Otherwise we show the totals alone. A missing record is never shown as a vote, an absence or a vacancy.
          </li>
          <li>
            Party and vote use separate colors: blue and red for party, green and brown for yea and nay, and open gray
            marks for members who didn&apos;t vote yea or nay. Each category also has its own pattern.
          </li>
          <li>
            A line for the votes needed appears only where the Texas Legislative Council&apos;s guide gives the rule and
            the record shows it applies: a simple majority to pass a bill, and four-fifths to suspend the three-day rule.
            For joint resolutions and amendments the rule depends on facts the record doesn&apos;t include, so it is
            explained in words instead.
          </li>
          <li>The result is the official wording. We never decide from the counts whether something passed.</li>
        </ul>
      </section>

      <section className="space-y-3" aria-labelledby="limits">
        <h2 id="limits" className="border-b-2 border-ink pb-1 text-2xl">
          Known limitations
        </h2>
        <ul className="ml-5 list-disc space-y-2">
          <li>Bills filed for the 90th Legislature are loaded, but the 89th Legislature has only a small sample.</li>
          <li>
            House record votes show the counts and each member&apos;s vote from the official House Journal, with names as
            the journal prints them. A member list is shown only when it adds up to the journal&apos;s totals. Senate
            member votes are not included yet. A vote appears once the House publishes that day&apos;s final journal.
          </li>
          <li>
            Party and district appear only when a member can be matched with certainty to the Open States record for that
            Legislature. Members of the 90th Legislature are added after they take office.
          </li>
          <li>Bill analyses are linked but not stored. Very long bill versions are shown in part, with a link to the full official text.</li>
        </ul>
      </section>
    </article>
  );
}
