"use client";
// The front page's introduction, one left-aligned column: the date, the headline (typed one sentence at a time,
// components/edition/typewriter-headline.tsx) and the caption under it. The animation can be paused from the date
// line, before the headline in reading and tab order (WCAG 2.2.2); with reduced motion or without script nothing
// moves, so there is no control to show.
import { useState } from "react";
import { keepLastWordsTogether } from "@/lib/typography";
import { TypewriterHeadline } from "./typewriter-headline";

export function FrontIntro({
  dateline,
  phrases,
  still,
  caption,
  more,
}: {
  dateline: string;
  phrases: readonly string[];
  still: number;
  /** The caption under the headline, at every width. */
  caption: string;
  /** A second sentence for phones and tablets, where the choices come after the headline rather than beside it. */
  more: string;
}) {
  const [paused, setPaused] = useState(false);
  return (
    <section aria-labelledby="front" className="front-intro grid-page">
      <p className="front-intro__date text-body text-ink-muted">
        <span className="tabular-nums">{dateline}</span>
        <button type="button" className="front-intro__pause" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
          {paused ? "Play the headline" : "Pause the headline"}
        </button>
      </p>
      {/* One h1: the sentences are typed in turn in a box held to the tallest; screen readers hear the still one. */}
      <h1 id="front" className="type-display front-intro__title">
        <TypewriterHeadline phrases={phrases} still={still} paused={paused} />
      </h1>
      <p className="front-intro__caption">
        {keepLastWordsTogether(caption)}
        <span className="lg:hidden"> {keepLastWordsTogether(more)}</span>
      </p>
    </section>
  );
}
