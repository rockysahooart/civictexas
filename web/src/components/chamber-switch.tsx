"use client";
// The Legislature's two chambers, one at a time on phones and tablets (docs/design-system.md, "Phones: less
// scrolling"): a two-tab switch, House and Senate, over one chamber's counts, seats and member list, so the Senate is
// one tap away rather than a House's length further down. ARIA tabs: arrow keys, Home and End move between them, and
// the panel is the tab's. A link to #house or #senate shows that chamber. From 1024px both chambers are on the page
// as before (side by side on the widest screens), and without script they are one after the other at every width.
import { useEffect, useRef, useState } from "react";
import { useNarrow } from "./sheet";

type Chamber = { id: string; label: string; content: React.ReactNode };

export function ChamberSwitch({ chambers, className }: { chambers: Chamber[]; className?: string }) {
  const narrow = useNarrow();
  const [active, setActive] = useState(chambers[0]?.id);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // A link to a chamber's section shows that chamber.
  useEffect(() => {
    const sync = () => {
      const id = window.location.hash.slice(1);
      if (chambers.some((c) => c.id === id)) setActive(id);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [chambers]);

  const on = narrow === true;
  const select = (i: number) => {
    const c = chambers[(i + chambers.length) % chambers.length];
    setActive(c.id);
    tabs.current[(i + chambers.length) % chambers.length]?.focus();
  };
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: chambers.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    select(to);
  };

  return (
    <div className={className} data-chamber-switch="" data-pending={narrow === null ? "" : undefined}>
      <div role={on ? "tablist" : undefined} aria-label="Chamber" className="chamber-tabs">
        {chambers.map((c, i) => (
          <button
            key={c.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            id={`${c.id}-tab`}
            role={on ? "tab" : undefined}
            aria-selected={on ? active === c.id : undefined}
            aria-controls={on ? `${c.id}-panel` : undefined}
            tabIndex={on ? (active === c.id ? 0 : -1) : -1}
            onClick={() => setActive(c.id)}
            onKeyDown={(e) => onKey(e, i)}
            className="chamber-tabs__tab"
          >
            {c.label}
          </button>
        ))}
      </div>
      {chambers.map((c) => (
        <div
          key={c.id}
          id={`${c.id}-panel`}
          role={on ? "tabpanel" : undefined}
          aria-labelledby={on ? `${c.id}-tab` : undefined}
          hidden={on && active !== c.id}
          className="chamber-panel"
        >
          {c.content}
        </div>
      ))}
    </div>
  );
}
