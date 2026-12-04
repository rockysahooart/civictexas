"use client";

import { useEffect } from "react";

/**
 * Opens any <details> that contains the element named in the address hash, so
 * links like "#votes" or "#text" land on visible content even when the panel
 * starts closed. Runs on load and on every hash change.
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
      if (opened) requestAnimationFrame(() => target.scrollIntoView());
    }
    reveal();
    addEventListener("hashchange", reveal);
    return () => removeEventListener("hashchange", reveal);
  }, []);
  return null;
}
