"use client";
// The front page headline, typed one sentence at a time (lib/typewriter.ts): typed left to right, held, deleted, and
// the next typed in the same place. Nothing moves but the characters:
//  - Every sentence is laid out, invisibly, in one grid cell, so the box is always as tall as the longest at the
//    current width and text size; the page below never moves.
//  - The sentence being typed is laid out in full in the same cell, its untyped rest invisible, so a word never jumps
//    to the next line as it is typed and the balanced line breaks are the finished sentence's.
//  - Screen readers hear one stable headline (`still`); the typing layers are aria-hidden.
//  - With reduced motion, the still sentence is shown with no cursor and no timers run (the CSS decides what shows,
//    so there is no flash before hydration).
// The typing pauses while the headline is off screen or the tab is hidden.
import { useEffect, useMemo, useRef, useState } from "react";
import { advance, charactersOf, delayOf, initialState, type TypewriterState } from "@/lib/typewriter";
import { keepLastWordsTogether } from "@/lib/typography";

export function TypewriterHeadline({ phrases, still }: { phrases: readonly string[]; /** Index of the sentence screen readers hear and reduced motion shows. */ still: number }) {
  const lines = useMemo(() => phrases.map((p) => charactersOf(keepLastWordsTogether(p))), [phrases]);
  const lengths = useMemo(() => lines.map((l) => l.length), [lines]);
  const [state, setState] = useState<TypewriterState>(() => initialState(lengths));
  const box = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let current = initialState(lengths);
    let timer: number | undefined;
    let onScreen = true;

    const stop = () => {
      window.clearTimeout(timer);
      timer = undefined;
    };
    const run = () => {
      stop();
      if (reduce.matches || document.hidden || !onScreen) return;
      timer = window.setTimeout(() => {
        current = advance(current, lengths);
        setState(current);
        run();
      }, delayOf(current));
    };

    const seen = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? true;
      run();
    });
    seen.observe(el);
    reduce.addEventListener("change", run);
    document.addEventListener("visibilitychange", run);
    run();
    return () => {
      stop();
      seen.disconnect();
      reduce.removeEventListener("change", run);
      document.removeEventListener("visibilitychange", run);
    };
  }, [lengths]);

  const line = lines[state.phrase] ?? [];
  return (
    <>
      <span className="sr-only">{keepLastWordsTogether(phrases[still] ?? "")}</span>
      <span ref={box} className="typewriter" data-phase={state.phase} aria-hidden="true">
        {lines.map((l, i) => (
          <span key={i} className="typewriter__measure" data-still={i === still ? "" : undefined}>
            {l.join("")}
          </span>
        ))}
        <span className="typewriter__live">
          {line.slice(0, state.shown).join("")}
          <span className="typewriter__cursor" />
          <span className="typewriter__rest">{line.slice(state.shown).join("")}</span>
        </span>
      </span>
    </>
  );
}
