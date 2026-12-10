"use client";

import { useEffect } from "react";

/**
 * Opens any <details> that contains the element named in the address hash, so
 * links like "#votes" or "#text" land on visible content even when the panel
 * starts closed; a link to a section heading also opens that section's "Read
 * more". Runs on load and on every hash change.
 */
export function OpenOnHash() {
  useEffect(() => {
    function reveal() {
      const id = decodeURIComponent(location.hash.slice(1));
      if (!id) return;
      const target = document.getElementById(id);
      if (!target) return;
      let opened = false;
      for (let el: HTMLElement | null = target; el; el = el.parentElement) {
        if (el instanceof HTMLDetailsElement && !el.open) {
          el.open = true;
          opened = true;
        }
      }
      // A link to a section's heading reads the whole section: open its "Read more" (components/more.tsx).
      if (/^H[1-6]$/.test(target.tagName))
        target.closest("section")?.querySelectorAll<HTMLDetailsElement>(":scope > details.more").forEach((d) => {
          if (!d.open) {
            d.open = true;
            opened = true;
          }
        });
      if (opened) requestAnimationFrame(() => target.scrollIntoView());
    }
    reveal();
    addEventListener("hashchange", reveal);
    return () => removeEventListener("hashchange", reveal);
  }, []);
  return null;
}
