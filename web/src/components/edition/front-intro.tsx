"use client";
// The front page's introduction, and nothing else in the first screen, as one composition (Dec 9, 2026): the date,
// the filing cabinet (filing-cabinet.tsx), the headline typed one sentence at a time (typewriter-headline.tsx), one
// sentence under it and one action. The action is stage 1's way to stage 2 (front-stage.tsx): the choices replace the
// introduction in the same place, every category closed, the address becomes /#your-edition so Back returns here,
// and focus moves to the choices' heading. Without script it is a plain link to the same place.
// The headline loops for longer than 5 s, so the reader can pause it (WCAG 2.2.2): a small icon button at the end of
// the date line, before the headline in reading and tab order, named for what it does ("Pause the animation", "Play
// the animation"). It holds the cabinet's looping take too. With reduced motion or without script
// nothing moves, so the control is not shown.
import { useState } from "react";
import { keepLastWordsTogether } from "@/lib/typography";
import { DISCOVER_HEADING } from "./discovery";
import { FilingCabinet } from "./filing-cabinet";
import { STAGE_HASH, changeStage, setEntered } from "./front-stage";
import { TypewriterHeadline } from "./typewriter-headline";

/** Two bars or a triangle, drawn in the text colour on a 16px square. */
function PauseIcon({ paused }: { paused: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      {paused ? <path d="M4.5 2.75v10.5L13 8z" fill="currentColor" /> : <path d="M4 3h2.75v10H4zM9.25 3H12v10H9.25z" fill="currentColor" />}
    </svg>
  );
}

export function FrontIntro({
  dateline,
  phrases,
  still,
  caption,
}: {
  dateline: string;
  phrases: readonly string[];
  still: number;
  /** The one sentence under the headline: what the site is, and that nothing chosen leaves the browser. */
  caption: string;
}) {
  const [paused, setPaused] = useState(false);
  const discover = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById(DISCOVER_HEADING);
    if (!target) return; // the plain link still works
    e.preventDefault();
    window.history.pushState(null, "", STAGE_HASH);
    changeStage(
      () => setEntered(true),
      () => {
        window.scrollTo({ top: 0, behavior: "instant" });
        document.getElementById(DISCOVER_HEADING)?.focus({ preventScroll: true });
      },
    );
  };
  const label = paused ? "Play the animation" : "Pause the animation";
  return (
    <section aria-labelledby="front" className="front-intro grid-page" data-paused={paused ? "" : undefined}>
      <div className="front-intro__inner">
        <p className="front-intro__date text-body text-ink-muted">
          <span className="tabular-nums">{dateline}</span>
          <button type="button" className="front-intro__pause" aria-label={label} title={label} onClick={() => setPaused((p) => !p)}>
            <PauseIcon paused={paused} />
          </button>
        </p>
        <div className="front-intro__figure">
          <FilingCabinet className="front-intro__cabinet" />
        </div>
        {/* One h1: the sentences are typed in turn in a box held to the tallest; screen readers hear the still one. */}
        <h1 id="front" className="type-display front-intro__title">
          <TypewriterHeadline phrases={phrases} still={still} paused={paused} />
        </h1>
        <p className="front-intro__caption">{keepLastWordsTogether(caption)}</p>
        <a href="#your-edition" className="button front-intro__cta" data-discover-cta onClick={discover}>
          Find bills for you
        </a>
      </div>
    </section>
  );
}
