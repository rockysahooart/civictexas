"use client";
// The front page as three stages of one experience (the owner's choice, Dec 9, 2026):
//   1. intro   — the introduction alone: date, cabinet, headline, caption and "Find bills for you".
//   2. choose  — the four categories, closed, with nothing about bills: open one, tick what applies.
//   3. bills   — once something is chosen and every category is closed again: the bills, with the categories still
//                there (closed, each marking what it holds) to reopen and change, the bills updating at once.
// Stages 2 and 3 replace the introduction in the same place, so nothing scrolls away. The address says which: the
// introduction at "/", the choices and bills at "/#your-edition", so Back from the choices returns to the introduction
// and links from other pages land on the choices. Without script every part shows in order, as a plain page.
import { useLayoutEffect, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

export const STAGE_HASH = "#your-edition";
export type Stage = "intro" | "choose" | "bills";

let entered = false;
let bills = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const current = (): Stage => (!entered ? "intro" : bills ? "bills" : "choose");

/** Leave or return to the introduction. */
export function setEntered(on: boolean) {
  if (entered === on) return;
  entered = on;
  emit();
}

/** The choices component says whether its bills are on show (stage 3) or not (stage 2). */
export function setBillsShown(on: boolean) {
  if (bills === on) return;
  bills = on;
  emit();
}

export function useStage(): Stage {
  return useSyncExternalStore(subscribe, current, () => "intro");
}

/** Change stage with a short cross-fade where the browser has view transitions and motion is welcome; at once
 *  otherwise. `after` runs once the new stage is in the page (to move focus or scroll). */
export function changeStage(update: () => void, after?: () => void) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || reduce) {
    flushSync(update);
    after?.();
    return;
  }
  const t = document.startViewTransition(() => {
    flushSync(update);
    after?.();
  });
  // A transition cut short by the next one still makes its change; only the animation is skipped.
  t.ready.catch(() => {});
  t.finished.catch(() => {});
}

/** The front page's stages: the introduction and the choices, in one place, with the stage on the wrapper for the
 *  stylesheet. The address decides on arrival and on Back and Forward. */
export function FrontStages({ children }: { children: React.ReactNode }) {
  const stage = useStage();
  useLayoutEffect(() => {
    setEntered(window.location.hash === STAGE_HASH);
    const sync = () => {
      const on = window.location.hash === STAGE_HASH;
      if (on !== entered) changeStage(() => setEntered(on));
    };
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);
  return (
    <div className="front-stages" data-stage={stage}>
      {children}
    </div>
  );
}
