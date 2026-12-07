"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * The bill page's section index: a quiet row of links on a hairline, each a
 * part letter and the label in Inter Medium 14, 44px tall.
 *
 * - Sticky at every width, directly under the global header, scrolling up or down.
 *   It is a direct child of the bill page's <article>, so it stays pinned for the
 *   whole page (a sticky element only sticks inside its parent).
 * - The tab of the section being read is ink on a 2px ink underline and carries
 *   aria-current="location". It follows scrolling (the jump to an anchor is
 *   instant, so the clicked section is the one in view) and is set at once on click.
 * - Links are plain anchors: they work without JavaScript, by keyboard, and land
 *   below the header and this bar (scroll-padding-top in globals.css).
 * - On phones the row scrolls sideways; the active tab is brought into view
 *   within the row only (the page never jumps), smoothly unless the reader
 *   prefers reduced motion.
 */
export function DossierNav({ items, className }: { items: { id: string; label: string; part?: string }[]; className?: string }) {
  const [active, setActive] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const nav = navRef.current;
      // A section is "in view" once its top passes the bottom of the sticky bar.
      const line = (nav ? nav.getBoundingClientRect().bottom : 0) + 24;
      let current: string | null = null;
      for (const { id } of items) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      if (atEnd && items.length) {
        const last = document.getElementById(items[items.length - 1].id);
        if (last && last.getBoundingClientRect().top < window.innerHeight) current = items[items.length - 1].id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [items]);

  // Keep the active tab visible inside the row (phones), without moving the page.
  useEffect(() => {
    const list = listRef.current;
    if (!list || !active) return;
    const tab = list.querySelector<HTMLElement>(`a[href="#${CSS.escape(active)}"]`);
    if (!tab) return;
    const left = tab.offsetLeft - list.offsetLeft;
    const right = left + tab.offsetWidth;
    if (left >= list.scrollLeft && right <= list.scrollLeft + list.clientWidth - 32) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.scrollTo({ left: Math.max(0, left - 16), behavior: reduce ? "auto" : "smooth" });
  }, [active]);

  return (
    <nav
      ref={navRef}
      aria-label="Sections of this record"
      className={cn("sticky-under-masthead sticky z-20 -mx-[var(--page-inline)] bg-paper px-[var(--page-inline)] py-2", className)}
    >
      <ul
        ref={listRef}
        className="flex gap-x-6 overflow-x-auto border-b border-rule pr-8 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] [scrollbar-width:none] sm:pr-0 sm:[mask-image:none] lg:gap-x-8"
      >
        {items.map((item) => {
          const isActive = item.id === active;
          return (
            <li key={item.id} className="shrink-0">
              <a
                href={`#${item.id}`}
                aria-current={isActive ? "location" : undefined}
                onClick={() => setActive(item.id)}
                className={cn(
                  // The section being read: ink text on a 2px ink underline that sits on
                  // the row's hairline. No fill, no box.
                  "-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 text-body font-semibold whitespace-nowrap no-underline",
                  isActive ? "border-ink text-ink" : "border-transparent text-ink-muted hover:border-rule-dashed hover:text-ink",
                )}
              >
                {item.part && (
                  <span aria-hidden="true" className="type-label text-ink-muted">
                    {item.part}
                  </span>
                )}
                {item.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
