"use client";
// The entry loader: the archival filing cabinet (Archival Machine v1.0.0, from the TexCivic loading study), shown
// on a visitor's first arrival and never again in the same browser session (lib/entry-loader.ts says why a session
// cookie). The root layout renders it only when that cookie is absent, so it is in the server's HTML and covers the
// page from the first paint; the page itself is rendered underneath, complete, the whole time.
//  - It never holds the page back: it goes as soon as the page has loaded and its fonts are ready, or when the
//    reader presses a key, clicks, taps or scrolls, and after at most one 8 s cycle of the mechanism. That limit is
//    also kept in CSS (entry-loader.css), so the loader goes even if this script never runs.
//  - It is decoration: aria-hidden and inert, so screen readers hear the page and nothing in it takes focus. Tab
//    goes straight to "Skip to content", and the key press that moves focus also ends the loader.
//  - With reduced motion the cabinet stands still at rest, the status line changes without moving, and it goes
//    without a fade.
// The animation is CSS only; this component just decides when to stop showing it.
import { useEffect, useState } from "react";
import {
  ENTRY_LOADER_DISMISS_EVENTS,
  ENTRY_LOADER_FADE_MS,
  ENTRY_LOADER_MESSAGES,
  remainingMs,
  serializeEntryCookie,
} from "@/lib/entry-loader";
import "./entry-loader.css";

type Phase = "showing" | "leaving" | "gone";

function pageReady(): Promise<unknown> {
  const loaded =
    document.readyState === "complete"
      ? Promise.resolve()
      : new Promise<void>((resolve) => window.addEventListener("load", () => resolve(), { once: true }));
  return Promise.all([loaded, document.fonts?.ready]);
}

/** A drawer of the cabinet, labelled A–D from the top (the labels are empty card holders, as on a real cabinet). */
function Drawer({ n }: { n: 1 | 2 | 3 | 4 }) {
  return (
    <div className={`tca-m-steel tca-drawer tca-d${n}`}>
      <i className="fr">
        <b className="tca-label" />
        <b className="tca-handle" />
      </i>
      <i className="tp tca-files" />
      <i className="rt" />
    </div>
  );
}

function Folder({ which }: { which: "a" | "b" }) {
  return (
    <div className={`tca-m-folder tca-folder tca-f${which}`}>
      <i className="fr">
        <b className="tca-tab" />
      </i>
      <i className="tp" />
      <i className="rt" />
    </div>
  );
}

export function EntryLoader() {
  const [phase, setPhase] = useState<Phase>("showing");

  useEffect(() => {
    // Remembered from the moment it is seen, so a reload or a link opened in another tab doesn't play it again.
    document.cookie = serializeEntryCookie(window.location.protocol === "https:");

    let ended = false;
    let fade: number | undefined;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const end = () => {
      if (ended) return;
      ended = true;
      window.clearTimeout(limit);
      for (const type of ENTRY_LOADER_DISMISS_EVENTS) window.removeEventListener(type, end, true);
      if (reduce) {
        setPhase("gone");
        return;
      }
      setPhase("leaving");
      fade = window.setTimeout(() => setPhase("gone"), ENTRY_LOADER_FADE_MS);
    };

    // Declared after `end`, which reads it: nothing can call `end` before this line.
    const limit = window.setTimeout(end, remainingMs(performance.now()));
    for (const type of ENTRY_LOADER_DISMISS_EVENTS) window.addEventListener(type, end, { capture: true, passive: true });
    pageReady().then(end, end);
    return () => {
      ended = true;
      window.clearTimeout(limit);
      window.clearTimeout(fade);
      for (const type of ENTRY_LOADER_DISMISS_EVENTS) window.removeEventListener(type, end, true);
    };
  }, []);

  if (phase === "gone") return null;
  return (
    <div className="tca-entry" data-entry-loader={phase} aria-hidden="true" inert>
      <div className="tca">
        <div className="tca-stage">
          <div className="tca-cam">
            <div className="tca-cube">
              <i className="bk" />
              <i className="lf" />
              <i className="bt" />
            </div>
            <div className="tca-m-ink tca-plinth">
              <i className="fr" />
              <i className="tp" />
              <i className="rt" />
            </div>
            <div className="tca-m-steel tca-body">
              <i className="bk tca-interior" />
              <i className="tp" />
              <i className="rt" />
            </div>
            <Drawer n={1} />
            <Drawer n={2} />
            <Drawer n={3} />
            <Drawer n={4} />
            <Folder which="a" />
            <Folder which="b" />
            <div className="tca-m-ink tca-rail">
              <i className="fr" />
              <i className="rt" />
            </div>
            <div className="tca-m-cobalt tca-marker">
              <i className="fr" />
              <i className="tp" />
              <i className="rt" />
            </div>
            <div className="tca-cube">
              <i className="fr" />
              <i className="rt" />
              <i className="tp" />
            </div>
          </div>
        </div>
        <div className="tca-ind">
          <div className="tca-msgs">
            {ENTRY_LOADER_MESSAGES.map((m) => (
              <span key={m} className="tca-msg">
                {m}
              </span>
            ))}
          </div>
          <div className="tca-track">
            <b className="tca-sweep" />
          </div>
          <div className="tca-cap">
            <span>Active drawer</span>
            <span className="tca-dots">
              <b />
              <b />
              <b />
              <b />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
