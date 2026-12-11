"use client";
// The parts of the visitor's own edition around the discovery component (discovery.tsx): the statement of coverage
// and related bills not yet analyzed, and the later sections (new bills, since the last visit). Choices are kept in
// this browser only (edition-preferences.ts); the page data is the same for everyone (/api/edition, no parameters)
// and the matching happens here, so nothing about a visitor's life or work is ever sent.
import Link from "next/link";
import { useMemo, useState } from "react";
import { CHOICES, type Choice } from "@/lib/impact/choices";
import { developmentsSince, matchChoices, newProposals } from "@/lib/impact/edition";
import { possiblyRelated } from "@/lib/impact/lenses";
import { useBriefingIndex } from "@/lib/impact/use-index";
import { useEdition } from "@/lib/impact/use-edition";
import { useEditionPrefs, useLastVisit } from "@/lib/edition-preferences";
import { formatDate } from "@/lib/format";
import { keepLastWordsTogether } from "@/lib/typography";
import { Story, billHref } from "./story";

const AWAITING_PATH = "/awaiting-impact-analysis";

const lensKind = (c: Choice): "circumstances" | "professions" => (c.kind === "life" ? "circumstances" : "professions");

/**
 * The statement of coverage, under "About these results": what has been analyzed so far and where the rest is, and,
 * for choices with an official subject, the bills on related topics that aren't analyzed yet.
 */
export function Coverage({ held, analyzed, chosen }: { held: number; analyzed: number; chosen: string[]; ready?: boolean }) {
  const [related, setRelated] = useState(false);
  const choices = chosen.map((id) => CHOICES.get(id)).filter((c): c is Choice => Boolean(c));
  const lenses = [...new Map(choices.filter((c) => c.lens).map((c) => [`${lensKind(c)}:${c.lens}`, c])).values()];
  return (
    <div className="prefs__coverage space-y-2 text-ink-muted">
      <p>
        {keepLastWordsTogether(
          `We match bills to what you choose through each bill’s reviewed summary. ${analyzed.toLocaleString("en-US")} of ${held.toLocaleString("en-US")} bills are analyzed so far.`,
        )}{" "}
        <Link href={AWAITING_PATH} className="link whitespace-nowrap">
          Not yet analyzed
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
            <Link href={billHref(b)} className="toc-link font-medium">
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
      {/* After the discovery component, on its column lines: the heading beside, the briefs in the reading area. */}
      <section aria-labelledby="new-proposals-heading" id="new-proposals" className="split">
        <div className="split__aside">
          <h2 id="new-proposals-heading" className="section-head type-section">
            New bills for you
          </h2>
          <p className="caption-aside measure text-ink-muted">Filed in the last 14 days.</p>
        </div>
        <div className="split__main">
          {fresh.length === 0 ? (
            <p className="measure">No new analyzed bills on what you chose.</p>
          ) : (
            <ul className="story-columns">
              {fresh.slice(0, 6).map((m) => (
                <li key={`${m.bill.session_id}-${m.bill.identifier}`}>
                  <Story bill={m.bill} evidence={m.evidence} size="brief" headingLevel={3} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {since && (
        <section aria-labelledby="since-heading" id="since-last-visit" className="split">
          <div className="split__aside">
            <h2 id="since-heading" className="section-head type-section">
              What’s new since your last visit
            </h2>
            <p className="measure text-ink-muted">{keepLastWordsTogether(`New filings and official actions since ${formatDate(since)}.`)}</p>
          </div>
          <div className="split__main">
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
