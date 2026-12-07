"use client";

import { useState } from "react";
import { HELP_COOKIE, type HelpPreference, serializeHelpCookie } from "@/lib/help/preference";

/**
 * Switches Help Mode by flipping an attribute on <html> and saving a cookie.
 * No navigation, no refetch: forms, filters and scroll position are untouched.
 */
/** The first element below the sticky header that isn't help content. */
function readingAnchor(): Element | null {
  if (window.scrollY < 1) return null;
  // The anchor must be small: a tall container's top stays put while help
  // notes inside it push the visible text down.
  const xs = [Math.min(window.innerWidth / 2, 200), 24, window.innerWidth - 24];
  for (const y of [140, 180, 220, 280]) {
    for (const x of xs) {
      let el = document.elementFromPoint(x, y);
      while (el && el.closest(".help-only, .help-off-only")) el = el.closest(".help-only, .help-off-only")!.parentElement;
      if (!el || el === document.body || el === document.documentElement) continue;
      if (el.getBoundingClientRect().height <= 160) return el;
    }
  }
  return null;
}

export function HelpToggle({ initial }: { initial: HelpPreference }) {
  const [pref, setPref] = useState<HelpPreference>(initial);
  const [announcement, setAnnouncement] = useState("");
  const on = pref === "on";

  function toggle() {
    const next: HelpPreference = on ? "off" : "on";
    // Keep the reader's place: note what is at the top of the viewport, then
    // undo any shift caused by help content appearing or disappearing above it.
    // (Not every browser anchors scrolling on its own.)
    const anchor = readingAnchor();
    const before = anchor?.getBoundingClientRect().top ?? 0;
    document.documentElement.dataset.help = next;
    if (anchor) {
      const shift = anchor.getBoundingClientRect().top - before;
      if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: "instant" });
    }
    document.cookie = serializeHelpCookie(next, window.location.protocol === "https:");
    setPref(next);
    setAnnouncement(next === "on" ? "Help Mode on. Short explanations are shown next to terms and records." : "Help Mode off.");
  }

  return (
    <>
      {/* A switch (role=switch, aria-checked). The track, the knob's side and the words On/Off all change, so the
          state never rests on color. */}
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={toggle}
        data-cookie={HELP_COOKIE}
        className="group inline-flex min-h-11 shrink-0 items-center gap-2 px-1 min-[25rem]:gap-2.5 text-body font-semibold whitespace-nowrap hover:underline"
      >
        Help Mode
        <span
          aria-hidden="true"
          className="relative inline-flex h-6 w-10 shrink-0 items-center border-[1.5px] border-ink bg-paper group-aria-checked:border-select group-aria-checked:bg-select"
        >
          <span className="absolute left-[3px] size-3.5 bg-ink transition-[left] group-aria-checked:left-[19px] group-aria-checked:bg-paper motion-reduce:transition-none" />
        </span>
        {/* On the narrowest phones the word gives way so the switch stays on the wordmark's line; the knob's
            side still shows the state. */}
        <span aria-hidden="true" className="hidden w-6 font-semibold text-ink-muted min-[25rem]:inline">
          {on ? "On" : "Off"}
        </span>
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </>
  );
}
