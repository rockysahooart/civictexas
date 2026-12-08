"use client";
// Development only (rendered by layout.tsx when NODE_ENV is "development"; never in a production build): the page
// grid drawn over the page, to check that text, rules and stories start and end on its lines. The columns come from
// the same tokens as the page (--page-max, --page-inline, --grid-cols, --grid-gap), and the horizontal lines mark the
// 4px baseline unit, with every sixth line (24px, one line of body text) stronger. Toggle with Alt+G or ?grid in the
// address; the choice lasts for the tab.
import { useEffect, useState } from "react";

const KEY = "texcivic.dev.grid";

export function GridOverlay() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    // After the first paint, so the server's render (no overlay) and the browser's first render match.
    const frame = requestAnimationFrame(() =>
      setOn(new URLSearchParams(window.location.search).has("grid") || sessionStorage.getItem(KEY) === "on"),
    );
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.code === "KeyG") {
        setOn((v) => {
          sessionStorage.setItem(KEY, v ? "off" : "on");
          return !v;
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  if (!on) return null;
  return (
    <div aria-hidden="true" className="grid-overlay" data-testid="grid-overlay">
      <div className="grid-overlay__columns">
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} className="grid-overlay__column" />
        ))}
      </div>
    </div>
  );
}
