"use client";
// The visitor's own edition. Choices are kept in this browser only (edition-preferences.ts); the page data is the
// same for everyone (/api/edition, no parameters) and the matching happens here, so nothing about a visitor's
// life or work is ever sent.
import Link from "next/link";
import { useMemo, useState } from "react";
import { CHOICES, FACETS, INDUSTRIES, describeChoices, type Choice } from "@/lib/impact/choices";
import { developmentsSince, matchChoices, newProposals, type EditionMatch } from "@/lib/impact/edition";
import { possiblyRelated } from "@/lib/impact/lenses";
import { useBriefingIndex } from "@/lib/impact/use-index";
import { useEdition } from "@/lib/impact/use-edition";
import type { EditionData } from "@/lib/impact/server";
import { useEditionPrefs, useLastVisit } from "@/lib/edition-preferences";
import { formatDate } from "@/lib/format";
import { keepLastWordsTogether } from "@/lib/typography";
import { Story, billHref } from "./story";

const AWAITING_PATH = "/awaiting-impact-analysis";
/** Stories shown in a section before "Show more": a lead, two beside it, four below. */
const FIRST = 7;
const SIDE = 2;
/** Longest headline set at the lead size. */
export const LEAD_MAX = 110;

const lensKind = (c: Choice): "circumstances" | "professions" => (c.kind === "life" ? "circumstances" : "professions");

/* ---- The chooser and the two personal sections -------------------------------------------------------------- */

const Check = () => (
  <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M2 6.5 4.75 9 10 3" />
  </svg>
);

export function PersonalEdition() {
  const { prefs, hydrated, toggle, setRemember, reset } = useEditionPrefs();
  const { state, retry } = useEdition();
  const data = state.status === "ready" ? state.data : null;
  const chosen = prefs.choices.map((id) => CHOICES.get(id)).filter((c): c is Choice => Boolean(c));
  const life = chosen.filter((c) => c.kind === "life");
  const work = chosen.filter((c) => c.kind === "work");
  const [editing, setEditing] = useState(false);
  const none = !hydrated || chosen.length === 0;
  const open = editing || none;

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
  const who = describeChoices(prefs.choices);

  return (
    <>
      <section aria-labelledby="your-edition-heading" id="your-edition" className="grid-page gap-y-6">
        <div className="col-span-full space-y-3">
          <h2 id="your-edition-heading" className="section-head type-pillar">
            {none ? "Choose what applies to you" : "For you"}
          </h2>
          <p id="your-edition-lede" className="type-lede measure" aria-live="polite">
            {none ? (
              "Pick anything that fits your life or work. This page will show the bills that could affect you. Your choices stay in this browser."
            ) : !data ? (
              "Finding the bills that could affect you…"
            ) : total === 0 ? (
              keepLastWordsTogether(`We’re still analyzing legislation relevant to your circumstances. You chose: someone who ${who}.`)
            ) : (
              keepLastWordsTogether(
                `${total} ${total === 1 ? "bill" : "bills"} could affect someone who ${who}.`,
              )
            )}
          </p>
        </div>

        {!none && (
          <div className="col-span-full flex flex-wrap items-center gap-x-5 gap-y-3">
            {!open && (
              <ul aria-label="What you chose" className="choice-list choice-list--chosen">
                {chosen.map((c) => (
                  <li key={c.id}>
                    <button type="button" className="choice" aria-pressed="true" onClick={() => toggle(c.id)}>
                      {c.label}
                      <span aria-hidden="true" className="text-lg leading-none">×</span>
                      <span className="sr-only">, remove</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className="button button-secondary"
              aria-expanded={open}
              aria-controls="edition-chooser"
              onClick={() => setEditing((v) => !v)}
            >
              {open ? "Done" : "Change your interests"}
            </button>
            <button type="button" className="link min-h-11 text-sm" onClick={() => { reset(); setEditing(false); }}>
              Clear all
            </button>
          </div>
        )}

        <div id="edition-chooser" hidden={!open} className="col-span-full lg:col-span-10 3xl:col-span-12">
          <Chooser
            chosen={prefs.choices}
            onToggle={(id) => {
              // Choosing keeps the choices open; they fold away only for a returning visitor or on "Done".
              setEditing(true);
              toggle(id);
            }}
          />
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={prefs.remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="size-5 accent-[var(--ink)]"
              />
              Remember on this device
            </label>
            <p className="text-ink-muted">
              Nothing you choose is sent to us.{" "}
              <Link href="/transparency#personalization" className="link">
                How this works
              </Link>
            </p>
          </div>
        </div>

        {state.status === "error" && (
          <div role="alert" className="col-span-full measure space-y-2">
            <p>The bills couldn’t be loaded. Your choices are still saved in this browser.</p>
            <button type="button" className="button button-secondary" onClick={retry}>
              Try again
            </button>
          </div>
        )}

        {data && chosen.length > 0 && <CoverageNote data={data} chosen={chosen} counts={counts} />}
      </section>

      {data && life.length > 0 && (
        <EditionSection
          id="your-life"
          title="Bills that could affect your life"
          matches={lifeMatches}
          empty="We’re still analyzing legislation relevant to your circumstances."
        />
      )}
      {data && work.length > 0 && (
        <EditionSection
          id="your-work"
          title="Bills that could affect your work"
          matches={workMatches}
          empty="We’re still analyzing legislation relevant to your circumstances."
        />
      )}
    </>
  );
}

function Chooser({ chosen, onToggle }: { chosen: string[]; onToggle: (id: string) => void }) {
  const showOccupations = (industry: string) =>
    chosen.includes(industry) || chosen.some((id) => CHOICES.get(id)?.parent === industry);
  const openIndustries = INDUSTRIES.filter((i) => i.occupations.length > 0 && showOccupations(i.choice.id));
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h3 className="type-section">Your life</h3>
        <div className="choice-facets">
          {FACETS.map((facet) => (
            <fieldset key={facet.id} className="choice-group min-w-0">
              <legend className="float-left pb-1 text-[0.9375rem] font-medium text-ink-muted md:pt-2.5 md:pb-0">{facet.label}</legend>
              <ul className="choice-list clear-left md:clear-none">
                {facet.choices.map((c) => (
                  <li key={c.id}>
                    <ChoiceBox choice={c} on={chosen.includes(c.id)} onToggle={onToggle} />
                  </li>
                ))}
              </ul>
            </fieldset>
          ))}
        </div>
      </div>
      <div className="space-y-4">
        <h3 className="type-section">Your work</h3>
        <fieldset className="choice-group min-w-0">
          <legend className="float-left pb-1 text-[0.9375rem] font-medium text-ink-muted md:pt-2.5 md:pb-0">Your field</legend>
          <ul className="choice-list clear-left md:clear-none">
            {INDUSTRIES.map(({ choice }) => (
              <li key={choice.id}>
                <ChoiceBox choice={choice} on={chosen.includes(choice.id)} onToggle={onToggle} />
              </li>
            ))}
          </ul>
        </fieldset>
        {openIndustries.map(({ choice, occupations }) => (
          <fieldset key={choice.id} className="choice-group min-w-0">
            <legend className="float-left pb-1 text-[0.9375rem] font-medium text-ink-muted md:pt-2.5 md:pb-0">
              Your job, if listed <span className="sr-only">in {choice.label}</span>
            </legend>
            <ul className="choice-list clear-left md:clear-none">
              {occupations.map((o) => (
                <li key={o.id}>
                  <ChoiceBox choice={o} on={chosen.includes(o.id)} onToggle={onToggle} />
                </li>
              ))}
            </ul>
          </fieldset>
        ))}
      </div>
    </div>
  );
}

function ChoiceBox({ choice, on, onToggle }: { choice: Choice; on: boolean; onToggle: (id: string) => void }) {
  return (
    <label className="choice">
      <input type="checkbox" checked={on} onChange={() => onToggle(choice.id)} />
      <span aria-hidden="true" className="choice__mark">
        <Check />
      </span>
      {choice.label}
    </label>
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
    <div className="col-span-full measure space-y-1 text-[0.9375rem] leading-[1.55] text-ink-muted">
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
          "The Legislature lists these under topics close to what you chose. We haven’t analyzed them yet, so we can’t say whether or how they affect you.",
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
            className="col-span-full lg:col-span-7 3xl:col-span-9"
          />
          {side.length > 0 && (
            <ul className="col-span-full space-y-10 lg:col-span-5 3xl:col-span-7">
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
