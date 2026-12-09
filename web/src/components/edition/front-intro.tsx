"use client";
// The front page's introduction, and nothing else in the first screen: the date, the headline (typed one sentence at
// a time, components/edition/typewriter-headline.tsx), one sentence under it and one action. The action opens the
// first category of the discovery component below (discovery.tsx), brings it into view and moves focus to its
// heading; without script it is a plain link to the same place. The animation can be paused from the date line,
// before the headline in reading and tab order (WCAG 2.2.2); with reduced motion or without script nothing moves, so
// there is no control to show.
import { useState } from "react";
import { keepLastWordsTogether } from "@/lib/typography";
import { DISCOVER_HEADING, openDiscovery } from "./discovery";
import { TypewriterHeadline } from "./typewriter-headline";

export function FrontIntro({
  dateline,
  phrases,
  still,
  caption,
}: {
  dateline: string;
  phrases: readonly string[];
  still: number;
  /** The one sentence under the headline. */
  caption: string;
}) {
  const [paused, setPaused] = useState(false);
  const discover = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById(DISCOVER_HEADING);
    if (!target) return; // the plain link still works
    e.preventDefault();
    openDiscovery();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // After the category has opened, so the page doesn't grow under the scroll.
    requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      target.focus({ preventScroll: true });
    });
  };
  return (
    <section aria-labelledby="front" className="front-intro grid-page">
      <div className="front-intro__inner">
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
        <p className="front-intro__caption">{keepLastWordsTogether(caption)}</p>
        <div className="front-intro__action">
          <a href="#your-edition" className="button front-intro__cta" data-discover-cta onClick={discover}>
            Find bills for you
          </a>
          <p className="text-ink-muted">{keepLastWordsTogether("Nothing you choose leaves this browser.")}</p>
        </div>
      </div>
    </section>
  );
}
