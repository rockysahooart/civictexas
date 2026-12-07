"use client";
// The visitor's own edition. Choices are kept in this browser only (edition-preferences.ts); the page data is the
// same for everyone (/api/edition, no parameters) and the matching happens here, so nothing about a visitor's
// life or work is ever sent.
import Link from "next/link";
import { useMemo, useState } from "react";
import { COVERAGE } from "@/config/coverage";
import { CHOICES, type Choice } from "@/lib/impact/choices";
import { developmentsSince, matchChoices, newProposals, type EditionMatch } from "@/lib/impact/edition";
import { possiblyRelated } from "@/lib/impact/lenses";
import { useBriefingIndex } from "@/lib/impact/use-index";
import { useEdition } from "@/lib/impact/use-edition";
import { useEditionPrefs, useLastVisit } from "@/lib/edition-preferences";
import { formatDate } from "@/lib/format";
import { keepLastWordsTogether } from "@/lib/typography";
import { PreferenceRail } from "./preference-rail";
import { Story, billHref } from "./story";

const AWAITING_PATH = "/awaiting-impact-analysis";
/** Stories shown in a section before "Show more": a lead and six briefs. */
const FIRST = 7;
/** Longest headline set at the lead size. */
export const LEAD_MAX = 110;

const lensKind = (c: Choice): "circumstances" | "professions" => (c.kind === "life" ? "circumstances" : "professions");

/* ---- The chooser and the two personal sections -------------------------------------------------------------- */

export function PersonalEdition({
  children,
  held,
  analyzed,
}: {
  children?: React.ReactNode;
  /** Bills on the site, and how many have a reviewed analysis: from the server, so the coverage line is there at once. */
  held: number;
  analyzed: number;
}) {
  const { prefs, hydrated, toggle, setRemember, reset } = useEditionPrefs();
  const { state, retry } = useEdition();
  const data = state.status === "ready" ? state.data : null;
  const chosen = prefs.choices.map((id) => CHOICES.get(id)).filter((c): c is Choice => Boolean(c));
  const life = chosen.filter((c) => c.kind === "life");
  const work = chosen.filter((c) => c.kind === "work");
  const none = !hydrated || chosen.length === 0;

  // How many analyzed bills each choice has, for the coverage note.
  const counts = useMemo(() => {
    const out = new Map<string, number>();
    if (!data) return out;
    for (const id of CHOICES.keys()) out.set(id, matchChoices(data.bills, [id]).length);
    return out;
  }, [data]);
  const lifeMatches = useMemo(
    () => (data ? matchChoices(data.bills, prefs.choices.filter((id) => CHOICES.get(id)?.kind === "life")) : []),
    [data, prefs.choices],
  );
  const workMatches = useMemo(
    () => (data ? matchChoices(data.bills, prefs.choices.filter((id) => CHOICES.get(id)?.kind === "work")) : []),
    [data, prefs.choices],
  );
  const total = new Set([...lifeMatches, ...workMatches].map((m) => `${m.bill.session_id}-${m.bill.identifier}`)).size;

  // One page, one scroll. The interests across the page, then the bills: on arrival nothing is ticked and the bills
  // that reach the most Texans take the whole width; once something is chosen, the bills chosen for you take the
  // wide columns and what's happening in Texas a narrower column beside them (.foryou-band in globals.css).
  return (
    <div className="foryou-band">
      <section aria-labelledby="your-edition-heading" id="your-edition" className="foryou-rail">
        <div className="foryou-rail__head section-head">
          <h2 id="your-edition-heading" className="type-pillar">
            For you
          </h2>
          <p id="your-edition-lede" className="foryou-rail__lede" aria-live="polite">
            {none ? (
              keepLastWordsTogether("Tick anything that fits. The bills relevant to you appear as you go.")
            ) : !data ? (
              "Finding the bills relevant to you…"
            ) : total === 0 ? (
              keepLastWordsTogether("We’re still analyzing legislation relevant to what you chose.")
            ) : (
              <ResultsLink total={total} />
            )}
          </p>
        </div>

        <PreferenceRail
          chosen={chosen}
          remember={prefs.remember}
          onToggle={toggle}
          onClear={reset}
          onRemember={setRemember}
          coverage={<Coverage held={held} analyzed={analyzed} chosen={hydrated ? chosen : []} counts={counts} ready={Boolean(data)} />}
        />

        {state.status === "error" && (
          <div role="alert" className="measure space-y-2">
            <p>The bills couldn’t be loaded. Your choices are still saved in this browser.</p>
            <button type="button" className="button button-secondary" onClick={retry}>
              Try again
            </button>
          </div>
        )}

      </section>

      <div id="for-you-results" className="foryou-feed">
        <div className="foryou-main">
          {data && life.length > 0 && (
            <EditionSection
              id="your-life"
              title="Bills relevant to your life"
              matches={lifeMatches}
              empty="We’re still analyzing legislation relevant to your circumstances."
            />
          )}
          {data && work.length > 0 && (
            <EditionSection
              id="your-work"
              title="Bills relevant to your work"
              matches={workMatches}
              empty="We’re still analyzing legislation relevant to your circumstances."
            />
          )}
        </div>
        <div className="foryou-side">{children}</div>
      </div>
    </div>
  );
}

/**
 * "View 214 relevant bills ↓": the count of what the choices find, as the way to it. It follows the choices as they
 * change, but the page never moves on its own: only following the link scrolls, smoothly unless the reader asks for
 * reduced motion, and focus goes to the first section of results so keyboard and screen-reader users land there too.
 */
function ResultsLink({ total }: { total: number }) {
  const go = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const target = document.querySelector<HTMLElement>("#for-you-results h2");
    if (!target) return; // the plain anchor still works
    e.preventDefault();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    target.focus({ preventScroll: true });
  };
  return (
    <a href="#for-you-results" className="results-link" onClick={go}>
      View {total.toLocaleString("en-US")} relevant {total === 1 ? "bill" : "bills"}
      <span aria-hidden="true"> ↓</span>
    </a>
  );
}

/**
 * The page's one statement of coverage, under the options: what has been analyzed so far, where the rest is, and
 * for a choice with nothing analyzed yet, that it is still being analyzed (never "nothing affects you").
 */
function Coverage({
  held,
  analyzed,
  chosen,
  counts,
  ready,
}: {
  held: number;
  analyzed: number;
  chosen: Choice[];
  counts: Map<string, number>;
  ready: boolean;
}) {
  const [related, setRelated] = useState(false);
  const empty = ready ? chosen.filter((c) => (counts.get(c.id) ?? 0) === 0) : [];
  const lenses = [...new Map(chosen.filter((c) => c.lens).map((c) => [`${lensKind(c)}:${c.lens}`, c])).values()];
  return (
    <div className="prefs__coverage space-y-2 text-ink-muted">
      {empty.length > 0 && (
        <p className="text-ink">
          {keepLastWordsTogether(`We’re still analyzing legislation relevant to ${listOf(empty.map((c) => c.label.toLowerCase()))}.`)}
        </p>
      )}
      <p>
        {keepLastWordsTogether(
          `So far we’ve analyzed ${analyzed.toLocaleString("en-US")} of the ${held.toLocaleString("en-US")} bills on this site (${COVERAGE.short}). A bill that isn’t listed may not be analyzed yet.`,
        )}{" "}
        <Link href={AWAITING_PATH} className="link whitespace-nowrap">
          What “not yet analyzed” means
        </Link>
        {lenses.length > 0 && (
          <>
            {" · "}
            <button type="button" className="link whitespace-nowrap" aria-expanded={related} onClick={() => setRelated((v) => !v)}>
              {related ? "Hide related bills" : "Related bills not yet analyzed"}
            </button>
          </>
        )}
      </p>
      {related && lenses.length > 0 && <PossiblyRelated chosen={lenses} />}
    </div>
  );
}

const listOf = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/** Bills related by official subject only, kept apart from the edition and never described as affecting anyone. */
function PossiblyRelated({ chosen }: { chosen: Choice[] }) {
  const { state, retry } = useBriefingIndex(true);
  const [shown, setShown] = useState(20);
  if (state.status === "loading") return <p className="meta text-ink-muted" role="status">Loading related bills…</p>;
  if (state.status === "error")
    return (
      <p role="alert">
        The related bills couldn’t be loaded.{" "}
        <button type="button" className="link" onClick={retry}>
          Try again
        </button>
      </p>
    );
  const bills = possiblyRelated(
    state.index.bills,
    state.index.subjects,
    chosen.map((c) => ({ kind: lensKind(c), id: c.lens! })),
  );
  return (
    <section aria-labelledby="possibly-related" className="space-y-3 pt-4 text-ink">
      <h3 id="possibly-related" className="type-subsection">
        Possibly related: {bills.length.toLocaleString("en-US")} {bills.length === 1 ? "bill" : "bills"} not yet analyzed
      </h3>
      <p className="text-ink-muted">
        {keepLastWordsTogether(
          "The Legislature lists these under topics close to what you chose. We haven’t analyzed them yet, so we can’t yet say whether or how they relate to you.",
        )}
      </p>
      <ul className="space-y-2">
        {bills.slice(0, shown).map((b) => (
          <li key={`${b.session_id}-${b.identifier}`}>
            <Link href={billHref(b)} className="link font-semibold">
              {b.identifier}
            </Link>{" "}
            <span className="type-official text-body">{b.caption}</span>
          </li>
        ))}
      </ul>
      {bills.length > shown && (
        <button type="button" className="link min-h-11" onClick={() => setShown((n) => n + 40)}>
          Show more ({bills.length - shown} left)
        </button>
      )}
    </section>
  );
}

/* ---- A section of stories ----------------------------------------------------------------------------------- */

/** Fewer results than this, and the section points to the public edition as well. */
const LIMITED = 3;

function EditionSection({
  id,
  title,
  matches,
  empty,
  note,
}: {
  id: string;
  title: string;
  matches: EditionMatch[];
  empty: string;
  note?: (m: EditionMatch) => string | undefined;
}) {
  const [all, setAll] = useState(false);
  // The lead is set at display size, so it goes to the first of the strongest few whose headline is short enough.
  const leadAt = Math.max(0, matches.slice(0, 4).findIndex((m) => m.bill.analysis.headline.length <= LEAD_MAX));
  const lead = matches[leadAt];
  const rest = matches.filter((_, i) => i !== leadAt);
  const briefs = rest.slice(0, FIRST - 1);
  const more = rest.slice(FIRST - 1);
  return (
    <section aria-labelledby={`${id}-heading`} id={id} className="edition">
      {/* Focusable, so "View N relevant bills" can take keyboard and screen-reader users here. */}
      <h2 id={`${id}-heading`} tabIndex={-1} className="section-head type-pillar">
        {title}
        {matches.length > 0 && " "}
        {matches.length > 0 && (
          <span className="ml-2 align-middle text-body font-normal tracking-normal text-ink-muted tabular-nums">
            {matches.length}
            <span className="sr-only"> {matches.length === 1 ? "bill" : "bills"}</span>
          </span>
        )}
      </h2>
      {matches.length < LIMITED && (
        <p className="edition__note measure">
          {matches.length === 0 ? empty : "We’ve analyzed only a few bills on this so far."} Bills that reach the most
          people are in{" "}
          <a href="#texas" className="link whitespace-nowrap">
            What’s happening in Texas
          </a>
          .
        </p>
      )}
      {lead && (
        <>
          {/* One list on the page's column lines: the lead, then briefs (.edition__stories in globals.css). */}
          <ul className="edition__stories">
            <li className="edition__lead">
              <Story
                bill={lead.bill}
                evidence={lead.evidence}
                size={lead.bill.analysis.headline.length <= LEAD_MAX ? "lead" : "major"}
                note={note?.(lead)}
              />
            </li>
            {[...briefs, ...(all ? more : [])].map((m) => (
              <li key={`${m.bill.session_id}-${m.bill.identifier}`} className="edition__brief">
                <Story bill={m.bill} evidence={m.evidence} size="brief" note={note?.(m)} />
              </li>
            ))}
          </ul>
          {more.length > 0 && (
            <p>
              <button type="button" className="button button-secondary" aria-expanded={all} onClick={() => setAll((v) => !v)}>
                {all ? "Show fewer" : `Show ${more.length} more`}
              </button>
            </p>
          )}
        </>
      )}
    </section>
  );
}

/* ---- Later sections: new proposals and developments since the last visit ----------------------------------- */

export function PersonalLater() {
  const { prefs, hydrated } = useEditionPrefs();
  const since = useLastVisit(prefs, hydrated);
  const { state } = useEdition();
  const data = state.status === "ready" ? state.data : null;
  const matches = useMemo(() => (data ? matchChoices(data.bills, prefs.choices) : []), [data, prefs.choices]);
  if (!hydrated || !data || prefs.choices.length === 0) return null;
  const now = new Date();
  const fresh = newProposals(matches, now);
  const developments = since ? developmentsSince(matches, since) : [];
  return (
    <>
      <section aria-labelledby="new-proposals-heading" id="new-proposals" className="grid-page gap-y-6">
        <div className="col-span-full space-y-2 lg:col-span-4">
          <h2 id="new-proposals-heading" className="section-head type-section">
            New bills for you
          </h2>
          <p className="text-ink-muted">Filed in the last 14 days.</p>
        </div>
        <div className="col-span-full lg:col-span-8">
          {fresh.length === 0 ? (
            <p className="measure">None of the bills filed in the last 14 days that we’ve analyzed are about what you chose.</p>
          ) : (
            <ul className="story-columns">
              {fresh.slice(0, 8).map((m) => (
                <li key={`${m.bill.session_id}-${m.bill.identifier}`}>
                  <Story bill={m.bill} evidence={m.evidence} size="brief" headingLevel={3} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {since && (
        <section aria-labelledby="since-heading" id="since-last-visit" className="grid-page gap-y-6">
          <div className="col-span-full space-y-2 lg:col-span-4">
            <h2 id="since-heading" className="section-head type-section">
              What’s new since your last visit
            </h2>
            <p className="text-ink-muted">{keepLastWordsTogether(`New filings and official actions since ${formatDate(since)}.`)}</p>
          </div>
          <div className="col-span-full lg:col-span-8">
            {developments.length === 0 ? (
              <p className="measure">Nothing new on these bills since then.</p>
            ) : (
              <ul className="story-columns">
                {developments.slice(0, 12).map(({ match, kind }) => (
                  <li key={`${match.bill.session_id}-${match.bill.identifier}`}>
                    <Story
                      bill={match.bill}
                      evidence={match.evidence}
                      size="brief"
                      note={kind === "filed" ? "Newly filed" : "New action"}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </>
  );
}
