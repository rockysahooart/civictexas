"use client";
// The visitor's own edition. Choices are kept in this browser only (edition-preferences.ts); the page data is the
// same for everyone (/api/edition, no parameters) and the matching happens here, so nothing about a visitor's
// life or work is ever sent.
import Link from "next/link";
import { useMemo, useState } from "react";
import { CHOICES, type Choice } from "@/lib/impact/choices";
import { developmentsSince, matchChoices, newProposals, type EditionMatch } from "@/lib/impact/edition";
import { possiblyRelated } from "@/lib/impact/lenses";
import { useBriefingIndex } from "@/lib/impact/use-index";
import { useEdition } from "@/lib/impact/use-edition";
import type { EditionData } from "@/lib/impact/server";
import { useEditionPrefs, useLastVisit } from "@/lib/edition-preferences";
import { formatDate } from "@/lib/format";
import { keepLastWordsTogether } from "@/lib/typography";
import { PreferenceRail } from "./preference-rail";
import { Story, billHref } from "./story";

const AWAITING_PATH = "/awaiting-impact-analysis";
/** Stories shown in a section before "Show more": a lead, two beside it, four below. */
const FIRST = 7;
const SIDE = 2;
/** Longest headline set at the lead size. */
export const LEAD_MAX = 110;

const lensKind = (c: Choice): "circumstances" | "professions" => (c.kind === "life" ? "circumstances" : "professions");

/* ---- The chooser and the two personal sections -------------------------------------------------------------- */

export function PersonalEdition({ children }: { children?: React.ReactNode }) {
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

  // Desktop only: the options can fold to one line so they don't crowd the bills. They're open on a first visit
  // and while you're choosing; a returning reader starts with them folded and the choices named. Phones always
  // show them (the button and the folding are desktop-only in globals.css).
  const [open, setOpen] = useState<boolean | null>(null);
  if (hydrated && open === null) setOpen(chosen.length === 0);
  const folded = !none && open === false;

  // One page, one scroll. Phones: the interests, then the bills, in one column. Desktop: the interests across the
  // page; under them the bills chosen for you in the wide columns and what's happening in Texas in a narrower
  // column beside them (.foryou-band in globals.css).
  return (
    <div className="foryou-band">
      <section aria-labelledby="your-edition-heading" id="your-edition" className="foryou-rail" data-folded={folded || undefined}>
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
              <>
                {keepLastWordsTogether(`${total} ${total === 1 ? "bill is" : "bills are"} relevant to what you chose.`)}{" "}
                {/* Phones: the bills are below the interests; one tap takes you there. Desktop shows them alongside. */}
                <a href="#for-you-results" className="link whitespace-nowrap lg:hidden">
                  See them
                </a>
              </>
            )}
          </p>
          {!none && (
            <div className="foryou-rail__fold">
              {folded && <p className="foryou-rail__chosen">{keepLastWordsTogether(`You chose: ${listOf(chosen.map(chosenLabel))}.`)}</p>}
              <button
                type="button"
                className="link min-h-6 whitespace-nowrap"
                aria-expanded={!folded}
                aria-controls="edition-chooser"
                onClick={() => setOpen(folded)}
              >
                {folded ? "Change your choices" : "Hide the options"}
              </button>
            </div>
          )}
        </div>

        <PreferenceRail chosen={chosen} remember={prefs.remember} onToggle={toggle} onClear={reset} onRemember={setRemember} />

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
          {data && chosen.length > 0 && <CoverageNote data={data} chosen={chosen} counts={counts} />}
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
 * One short statement of what the edition is built from, and what it can't say yet. A choice with nothing
 * analyzed is named, so an empty result never reads as "nothing affects you".
 */
function CoverageNote({ data, chosen, counts }: { data: EditionData; chosen: Choice[]; counts: Map<string, number> }) {
  const [related, setRelated] = useState(false);
  const empty = chosen.filter((c) => (counts.get(c.id) ?? 0) === 0);
  const lenses = [...new Map(chosen.filter((c) => c.lens).map((c) => [`${lensKind(c)}:${c.lens}`, c])).values()];
  return (
    <div className="foryou-coverage measure space-y-1 text-[0.9375rem] leading-[1.55] text-ink-muted">
      {empty.length > 0 && (
        <p className="text-ink">
          {keepLastWordsTogether(`We’re still analyzing legislation relevant to ${listOf(empty.map((c) => c.label.toLowerCase()))}.`)}
        </p>
      )}
      <p>
        {keepLastWordsTogether(
          `So far we’ve analyzed ${data.bills.length} of the ${data.total.toLocaleString("en-US")} bills filed. A bill that isn’t listed may not be analyzed yet.`,
        )}
      </p>
      {lenses.length > 0 && (
        <p className="flex flex-wrap gap-x-5">
          <button type="button" className="link min-h-11 text-ink" aria-expanded={related} onClick={() => setRelated((v) => !v)}>
            {related ? "Hide related bills" : "Related bills not yet analyzed"}
          </button>
          <Link href={AWAITING_PATH} className="link inline-flex min-h-11 items-center text-ink">
            What “not yet analyzed” means
          </Link>
        </p>
      )}
      {related && <PossiblyRelated chosen={lenses} />}
    </div>
  );
}

/** A choice as the folded line names it; a job says its field. */
const chosenLabel = (c: Choice) => (c.kind === "work" && c.id.includes(".") ? `${c.label} (${c.groupLabel.toLowerCase()})` : c.label);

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
            <span className="type-official text-[0.9375rem]">{b.caption}</span>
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
  const side = rest.slice(0, SIDE);
  const below = rest.slice(SIDE, FIRST - 1);
  const more = rest.slice(FIRST - 1);
  return (
    <section aria-labelledby={`${id}-heading`} id={id} className="grid-page gap-y-10">
      <h2 id={`${id}-heading`} className="section-head type-pillar col-span-full">
        {title}
        {matches.length > 0 && " "}
        {matches.length > 0 && (
          <span className="ml-2 align-middle text-base font-normal tracking-normal text-ink-muted tabular-nums">
            {matches.length}
            <span className="sr-only"> {matches.length === 1 ? "bill" : "bills"}</span>
          </span>
        )}
      </h2>
      {matches.length < LIMITED && (
        <p className="col-span-full measure -mt-4">
          {matches.length === 0 ? empty : "We’ve analyzed only a few bills on this so far."} Bills that reach the most
          people are in{" "}
          <a href="#texas" className="link whitespace-nowrap">
            What’s happening in Texas
          </a>
          .
        </p>
      )}
      {!lead ? null : (
        <>
          <Story
            bill={lead.bill}
            evidence={lead.evidence}
            size={lead.bill.analysis.headline.length <= LEAD_MAX ? "lead" : "major"}
            note={note?.(lead)}
            className="edition__lead col-span-full lg:col-span-7 3xl:col-span-9"
          />
          {side.length > 0 && (
            <ul className="edition__side col-span-full space-y-10 lg:col-span-5 3xl:col-span-7">
              {side.map((m) => (
                <li key={`${m.bill.session_id}-${m.bill.identifier}`}>
                  <Story bill={m.bill} evidence={m.evidence} size="brief" note={note?.(m)} />
                </li>
              ))}
            </ul>
          )}
          {(below.length > 0 || more.length > 0) && (
            <div className="col-span-full space-y-10">
              <ul className="story-columns">
                {[...below, ...(all ? more : [])].map((m) => (
                  <li key={`${m.bill.session_id}-${m.bill.identifier}`}>
                    <Story bill={m.bill} evidence={m.evidence} size="brief" note={note?.(m)} />
                  </li>
                ))}
              </ul>
              {more.length > 0 && (
                <button type="button" className="button button-secondary" aria-expanded={all} onClick={() => setAll((v) => !v)}>
                  {all ? "Show fewer" : `Show ${more.length} more`}
                </button>
              )}
            </div>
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
        <div className="col-span-full space-y-2 lg:col-span-4 3xl:col-span-5">
          <h2 id="new-proposals-heading" className="section-head type-section">
            New bills for you
          </h2>
          <p className="text-ink-muted">Filed in the last 14 days.</p>
        </div>
        <div className="col-span-full lg:col-span-8 3xl:col-span-11">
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
          <div className="col-span-full space-y-2 lg:col-span-4 3xl:col-span-5">
            <h2 id="since-heading" className="section-head type-section">
              What’s new since your last visit
            </h2>
            <p className="text-ink-muted">{keepLastWordsTogether(`New filings and official actions since ${formatDate(since)}.`)}</p>
          </div>
          <div className="col-span-full lg:col-span-8 3xl:col-span-11">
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
