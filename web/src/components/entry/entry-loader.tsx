"use client";
// The entry loader: the archival filing cabinet (Archival Machine v1.0.0, from the TexCivic loading study), shown
// on a visitor's first arrival and never again in the same browser session (lib/entry-loader.ts says why a session
// cookie). The root layout renders it only when that cookie is absent, so it is in the server's HTML and covers the
// page from the first paint; the page itself is rendered underneath, complete, the whole time.
//  - It plays one 5 s take and fades (the owner's length, Dec 8, 2026), with no text. The CSS times it: the cover's
//    own fade-out animation starts at 5 s, so this component waits for that animation to finish, and the loader ends
//    exactly when the take does (later only if the tab was in the background and the animation waited). If the
//    script never runs, the same animation still hides it.
//  - The reader can end it at once: a key, a click, a tap or a scroll.
//  - It is decoration: aria-hidden and inert, so screen readers hear the page and nothing in it takes focus. Tab
//    goes straight to "Skip to content", and the key press that moves focus also ends the loader.
//  - With reduced motion there is no take to play: the cabinet stands still at rest and goes, without a fade, as
//    soon as the page has loaded.
// The animation is CSS only; this component just decides when to stop showing it.
import { useEffect, useRef, useState } from "react";
import { ENTRY_LOADER_DISMISS_EVENTS, ENTRY_LOADER_FADE_MS, ENTRY_LOADER_MS, serializeEntryCookie } from "@/lib/entry-loader";
import "./entry-loader.css";

type Phase = "showing" | "leaving" | "gone";

function pageReady(): Promise<unknown> {
  const loaded =
    document.readyState === "complete"
      ? Promise.resolve()
      : new Promise<void>((resolve) => window.addEventListener("load", () => resolve(), { once: true }));
  return Promise.all([loaded, document.fonts?.ready]);
}

/** The cover's fade-out animation (tca-entry-out), which ends the 5 s take. */
function takeOf(cover: HTMLElement | null): Animation | undefined {
  return cover?.getAnimations?.().find((a) => (a as CSSAnimation).animationName === "tca-entry-out");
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
  const cover = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Remembered from the moment it is seen, so a reload or a link opened in another tab doesn't play it again.
    document.cookie = serializeEntryCookie(window.location.protocol === "https:");

    let ended = false;
    let fade: number | undefined;
    let fallback: number | undefined;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stopListening = () => {
      window.clearTimeout(fallback);
      for (const type of ENTRY_LOADER_DISMISS_EVENTS) window.removeEventListener(type, skip, true);
    };
    // The take ran to its end and faded out in CSS.
    const finished = () => {
      if (ended) return;
      ended = true;
      stopListening();
      setPhase("gone");
    };
    // Ended early, by the reader (or, with reduced motion, by the page being ready): fade, unless motion is reduced.
    function skip() {
      if (ended) return;
      ended = true;
      stopListening();
      if (reduce) {
        setPhase("gone");
        return;
      }
      setPhase("leaving");
      fade = window.setTimeout(() => setPhase("gone"), ENTRY_LOADER_FADE_MS);
    }

    for (const type of ENTRY_LOADER_DISMISS_EVENTS) window.addEventListener(type, skip, { capture: true, passive: true });
    if (reduce) {
      pageReady().then(skip, skip);
    } else {
      const take = takeOf(cover.current);
      if (take) take.finished.then(finished, () => {});
      // Without the Web Animations API, a timer stands in for the CSS clock.
      else fallback = window.setTimeout(finished, ENTRY_LOADER_MS + ENTRY_LOADER_FADE_MS);
    }
    return () => {
      ended = true;
      stopListening();
      window.clearTimeout(fade);
    };
  }, []);

  if (phase === "gone") return null;
  return (
    <div ref={cover} className="tca-entry" data-entry-loader={phase} aria-hidden="true" inert>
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
          <div className="tca-track">
            <b className="tca-sweep" />
          </div>
          <div className="tca-dots">
            <b />
            <b />
            <b />
            <b />
          </div>
        </div>
      </div>
    </div>
  );
}
