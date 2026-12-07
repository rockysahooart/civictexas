"use client";
// The visitor's own edition. Choices are kept in this browser only (edition-preferences.ts); the page data is the
// same for everyone (/api/edition, no parameters) and the matching happens here, so nothing about a visitor's
// life or work is ever sent.
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { CHOICES, FACETS, INDUSTRIES, describeChoices, type Choice } from "@/lib/impact/choices";
import { developmentsSince, matchChoices, newProposals, type EditionMatch } from "@/lib/impact/edition";
import { possiblyRelated } from "@/lib/impact/lenses";
import { useBriefingIndex } from "@/lib/impact/use-index";
import { useEdition } from "@/lib/impact/use-edition";
import type { EditionData } from "@/lib/impact/server";
import { useEditionPrefs, useLastVisit } from "@/lib/edition-preferences";
import { formatDate } from "@/lib/format";
import { keepLastWordsTogether } from "@/lib/typography";
import { cn } from "@/lib/utils";
import { Story, billHref } from "./story";

const AWAITING_PATH = "/awaiting-impact-analysis";
/** Stories shown in a section before "Show more". */
const FIRST = 7;
/** Longest headline set at the lead size. */
export const LEAD_MAX = 110;

const lensKind = (c: Choice): "circumstances" | "professions" => (c.kind === "life" ? "circumstances" : "professions");

function awaitingFor(data: EditionData, c: Choice): number {
  return c.lens ? (data.awaiting[lensKind(c)][c.lens] ?? 0) : 0;
}

/* ---- The chooser and the two personal sections -------------------------------------------------------------- */

export function PersonalEdition() {
  const { prefs, hydrated, toggle, setRemember, reset } = useEditionPrefs();
  const { state, retry } = useEdition();
  const data = state.status === "ready" ? state.data : null;
  const chosen = prefs.choices.map((id) => CHOICES.get(id)).filter((c): c is Choice => Boolean(c));
  const life = chosen.filter((c) => c.kind === "life");
  const work = chosen.filter((c) => c.kind === "work");
  const [editing, setEditing] = useState(false);
  const open = editing || chosen.length === 0;

  // How many verified bills each choice has, for the chooser and the coverage note.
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

  return (
    <>
      <section aria-labelledby="your-edition-heading" id="your-edition" className="grid-page gap-y-6">
        <div className="col-span-full space-y-3 lg:col-span-8 3xl:col-span-10">
          <p className="type-label text-kraft">Your edition</p>
          <h2 id="your-edition-heading" className="type-pillar">
            {!hydrated || chosen.length === 0
              ? "Tell TexCivic about your life and work"
              : keepLastWordsTogether(`For someone who ${describeChoices(prefs.choices)}`)}
          </h2>
          <p className="type-lede measure" aria-live="polite">
            {!hydrated || chosen.length === 0 ? (
              "Choose what applies to you. The page changes as you choose, nothing is sent anywhere, and no account is needed."
            ) : !data ? (
              "Finding the bills that could affect you…"
            ) : total === 0 ? (
              "We’re still analyzing legislation relevant to your circumstances. Bills with the broadest reach are below, in What’s changing in Texas."
            ) : (
              `${total} ${total === 1 ? "bill" : "bills"} with a reviewed, cited analysis could affect you.`
            )}
          </p>
        </div>

        {hydrated && chosen.length > 0 && (
          <div className="col-span-full flex flex-wrap items-center gap-x-4 gap-y-2 lg:col-span-4 lg:self-end 3xl:col-span-6">
            <button
              type="button"
              className="button button-secondary"
              aria-expanded={open}
              aria-controls="edition-chooser"
              onClick={() => setEditing((v) => !v)}
            >
              {open ? "Done choosing" : "Change what applies to you"}
            </button>
            <button type="button" className="link min-h-11" onClick={() => { reset(); setEditing(false); }}>
              Reset
            </button>
          </div>
        )}

        {hydrated && chosen.length > 0 && !open && (
          <ul aria-label="What you chose" className="col-span-full flex flex-wrap gap-2">
            {chosen.map((c) => (
              <li key={c.id}>
                <button type="button" className="chip" aria-pressed="true" onClick={() => toggle(c.id)}>
                  {c.label}
                  <span aria-hidden="true" className="chip__x">×</span>
                  <span className="sr-only">: remove</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div id="edition-chooser" hidden={!open} className="col-span-full">
          <Chooser
            chosen={prefs.choices}
            counts={data ? counts : null}
            onToggle={(id) => {
              // Choosing keeps the choices open; they fold into chips only for a returning visitor.
              setEditing(true);
              toggle(id);
            }}
          />
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={prefs.remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="size-5 accent-[var(--ink)]"
              />
              Remember my choices on this device
            </label>
            <p className="text-ink-muted">
              {keepLastWordsTogether(
                "Kept only in this browser. Not in the address, a cookie, analytics or our logs.",
              )}{" "}
              <Link href="/transparency#personalization" className="link">
                How this works
              </Link>
            </p>
          </div>
        </div>

        {state.status === "error" && (
          <div role="alert" className="col-span-full measure space-y-2">
            <p>The bills couldn’t be loaded. Your choices are safe in this browser.</p>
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
          title="What could affect your life"
          matches={lifeMatches}
          empty="We’re still analyzing legislation relevant to your circumstances."
        />
      )}
      {data && work.length > 0 && (
        <EditionSection
          id="your-work"
          title="What could affect your profession"
          matches={workMatches}
          empty="We’re still analyzing legislation relevant to your circumstances."
        />
      )}
    </>
  );
}

function Chooser({
  chosen,
  counts,
  onToggle,
}: {
  chosen: string[];
  counts: Map<string, number> | null;
  onToggle: (id: string) => void;
}) {
  const showOccupations = (industry: string) =>
    chosen.includes(industry) || chosen.some((id) => CHOICES.get(id)?.parent === industry);
  return (
    <div className="space-y-10">
      <div className="space-y-3">
        <h3 className="type-section">Your life</h3>
        <div className="chooser-grid">
          {FACETS.map((facet) => (
            <fieldset key={facet.id} className="min-w-0">
              <legend className="type-label pb-1 text-ink-muted">{facet.label}</legend>
              <ul>
                {facet.choices.map((c) => (
                  <li key={c.id}>
                    <ChoiceBox choice={c} on={chosen.includes(c.id)} count={counts?.get(c.id)} onToggle={onToggle} />
                  </li>
                ))}
              </ul>
            </fieldset>
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <h3 className="type-section">Your work</h3>
        <p className="measure text-sm text-ink-muted">
          {keepLastWordsTogether(
            "Choose your field. Where it lists occupations, choosing one adds what the bill says about your occupation to what it says about your field.",
          )}
        </p>
        <fieldset className="min-w-0">
          <legend className="sr-only">Your field</legend>
          <ul className="chooser-grid">
            {INDUSTRIES.map(({ choice, occupations }) => (
              <li key={choice.id} className="min-w-0">
                <ChoiceBox
                  choice={choice}
                  on={chosen.includes(choice.id)}
                  count={counts?.get(choice.id)}
                  onToggle={onToggle}
                />
                {occupations.length > 0 && showOccupations(choice.id) && (
                  <fieldset className="ml-8 border-l border-rule pl-3">
                    <legend className="type-label pt-1 text-ink-muted">Occupation (optional)</legend>
                    <ul>
                      {occupations.map((o) => (
                        <li key={o.id}>
                          <ChoiceBox choice={o} on={chosen.includes(o.id)} count={counts?.get(o.id)} onToggle={onToggle} />
                        </li>
                      ))}
                    </ul>
                  </fieldset>
                )}
              </li>
            ))}
          </ul>
        </fieldset>
      </div>
    </div>
  );
}

function ChoiceBox({
  choice,
  on,
  count,
  onToggle,
}: {
  choice: Choice;
  on: boolean;
  count: number | undefined;
  onToggle: (id: string) => void;
}) {
  const id = useId();
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-2.5 py-1.5">
      <input
        type="checkbox"
        checked={on}
        onChange={() => onToggle(choice.id)}
        className="mt-0.5 size-5 shrink-0 accent-[var(--ink)]"
        aria-describedby={count !== undefined ? `${id}-n` : undefined}
      />
      <span className="min-w-0">
        <span className={cn("block leading-[1.35]", on ? "font-semibold" : "font-medium")}>
          {keepLastWordsTogether(choice.label)}
        </span>
        {count !== undefined && (
          <span id={`${id}-n`} className="meta block text-ink-muted">
            {count === 0 ? "Still being analyzed" : `${count} ${count === 1 ? "bill" : "bills"} analyzed`}
          </span>
        )}
      </span>
    </label>
  );
}

/**
 * One short statement of what the edition is built from, and what it can't say yet. A choice with nothing
 * analyzed is named, with what's waiting, so an empty result never reads as "nothing affects you".
 */
function CoverageNote({ data, chosen, counts }: { data: EditionData; chosen: Choice[]; counts: Map<string, number> }) {
  const [related, setRelated] = useState(false);
  const empty = chosen.filter((c) => (counts.get(c.id) ?? 0) === 0);
  const lenses = [...new Map(chosen.filter((c) => c.lens).map((c) => [`${lensKind(c)}:${c.lens}`, c])).values()];
  const waiting = lenses.reduce((n, c) => n + awaitingFor(data, c), 0);
  return (
    <div className="col-span-full measure space-y-2 text-[0.9375rem] leading-[1.5]">
      <p>
        {keepLastWordsTogether(
          `Built from the ${data.bills.length} bills whose reviewed summary says, citing the text, who they affect and how, out of ${data.total.toLocaleString("en-US")} on record.` +
            (empty.length > 0
              ? ` We’re still analyzing legislation relevant to ${listOf(empty.map((c) => c.label.toLowerCase()))}.`
              : "") +
            " A bill that isn’t listed hasn’t been ruled out: it may not be analyzed yet." +
            (waiting > 0 ? " Bills on related subjects are waiting for analysis." : ""),
        )}
      </p>
      {lenses.length > 0 && (
        <p className="flex flex-wrap gap-x-4">
          <button type="button" className="link min-h-11" aria-expanded={related} onClick={() => setRelated((v) => !v)}>
            {related ? "Hide possibly related bills" : "Possibly related bills, not yet analyzed"}
          </button>
          <Link href={AWAITING_PATH} className="link inline-flex min-h-11 items-center">
            What “awaiting analysis” means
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
  if (state.status === "loading") return <p className="meta text-ink-muted">Loading…</p>;
  if (state.status === "error")
    return (
      <p role="alert">
        Couldn’t load them.{" "}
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
    <section aria-labelledby="possibly-related" className="space-y-3 border-t border-rule pt-4">
      <h3 id="possibly-related" className="type-subsection">
        Possibly related: {bills.length.toLocaleString("en-US")} {bills.length === 1 ? "bill" : "bills"} awaiting analysis
      </h3>
      <p className="text-sm text-ink-muted">
        {keepLastWordsTogether(
          "The Legislature files these under subjects related to what you chose. No reviewed analysis says who they affect or how, so they aren’t in your edition.",
        )}
      </p>
      <ul className="space-y-2">
        {bills.slice(0, shown).map((b) => (
          <li key={`${b.session_id}-${b.identifier}`} className="text-sm">
            <Link href={billHref(b)} className="link font-semibold">
              {b.identifier}
            </Link>{" "}
            <span className="type-official text-[0.9375rem]">{b.caption}</span>
          </li>
        ))}
      </ul>
      {bills.length > shown && (
        <button type="button" className="link min-h-11 text-sm" onClick={() => setShown((n) => n + 40)}>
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
  const side = rest.slice(0, FIRST - 1);
  const more = rest.slice(FIRST - 1);
  return (
    <section aria-labelledby={`${id}-heading`} id={id} className="grid-page gap-y-8">
      <h2 id={`${id}-heading`} className="section-head type-pillar col-span-full">
        {title}
        {matches.length > 0 && <span className="meta ml-3 align-middle font-normal text-ink-muted">{matches.length}</span>}
      </h2>
      {matches.length < LIMITED && (
        <p className="col-span-full measure">
          {matches.length === 0 ? empty : "Analysis of bills relevant to this is still limited."} Bills with the broadest
          reach are in{" "}
          <a href="#texas" className="link whitespace-nowrap">
            What’s changing in Texas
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
            <ul className="story-columns col-span-full content-start lg:col-span-5 3xl:col-span-7">
              {side.map((m) => (
                <li key={`${m.bill.session_id}-${m.bill.identifier}`}>
                  <Story bill={m.bill} evidence={m.evidence} size="brief" note={note?.(m)} />
                </li>
              ))}
            </ul>
          )}
          {more.length > 0 && (
            <div className="col-span-full space-y-8">
              {all && (
                <ul className="story-columns">
                  {more.map((m) => (
                    <li key={`${m.bill.session_id}-${m.bill.identifier}`}>
                      <Story bill={m.bill} evidence={m.evidence} size="brief" note={note?.(m)} />
                    </li>
                  ))}
                </ul>
              )}
              <button type="button" className="button button-secondary" aria-expanded={all} onClick={() => setAll((v) => !v)}>
                {all ? "Show fewer" : `Show ${more.length} more`}
              </button>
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
            New proposals relevant to you
          </h2>
          <p className="text-sm text-ink-muted">
            {keepLastWordsTogether("Filed in the last 14 days, by the official filing date. A filed bill is a proposal, not a law.")}
          </p>
        </div>
        <div className="col-span-full lg:col-span-8 3xl:col-span-11">
          {fresh.length === 0 ? (
            <p className="measure">No bill filed in the last 14 days has a complete analysis that names what you chose.</p>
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
              Developments since your last visit
            </h2>
            <p className="text-sm text-ink-muted">
              {keepLastWordsTogether(`Official filings and actions after ${formatDate(since)}, for what you chose.`)}
            </p>
          </div>
          <div className="col-span-full lg:col-span-8 3xl:col-span-11">
            {developments.length === 0 ? (
              <p className="measure">No new official filings or actions on these bills since then.</p>
            ) : (
              <ul className="story-columns">
                {developments.slice(0, 12).map(({ match, kind }) => (
                  <li key={`${match.bill.session_id}-${match.bill.identifier}`}>
                    <Story
                      bill={match.bill}
                      evidence={match.evidence}
                      size="brief"
                      note={kind === "filed" ? "Newly filed" : "New official action"}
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
