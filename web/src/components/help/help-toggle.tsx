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
    setAnnouncement(next === "on" ? "Help Mode on. Explanations are shown next to records." : "Help Mode off.");
  }

  return (
    <>
      {/* Figma 09.2: role=switch with aria-checked; On and Off are written, not shown by color. */}
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={toggle}
        data-cookie={HELP_COOKIE}
        className="group inline-flex min-h-11 shrink-0 items-center gap-2.5 border border-ink bg-surface pr-1.5 pl-3 text-sm font-semibold whitespace-nowrap aria-checked:bg-ink aria-checked:text-ink-inverse"
      >
        <span
          aria-hidden="true"
          className="hidden size-5 items-center justify-center border-[1.5px] border-current font-meta text-sm leading-none font-medium sm:inline-flex"
        >
          ?
        </span>
        Help Mode
        <span
          aria-hidden="true"
          className="inline-flex items-center border border-current px-2 py-1 font-meta text-[0.6875rem] leading-[1.4] font-medium tracking-[0.06em] uppercase group-aria-checked:border-folder group-aria-checked:bg-folder group-aria-checked:text-ink"
        >
          {on ? "On" : "Off"}
        </span>
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </>
  );
}
