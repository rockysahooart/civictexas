"use client";
// One fetch of the front page's data per page load, shared by every part of the page. The request has no
// parameters, so it reveals nothing about what a visitor chose; matching happens in the browser.
import { useCallback, useEffect, useState } from "react";
import type { EditionData } from "./server";

let pending: Promise<EditionData> | null = null;
/** The data once it has arrived, so a page shown again in the same tab (Back from a bill) renders it at once, at its
 *  full height, and the reader's place can be restored without the page growing under them. */
let resolved: EditionData | null = null;

function load(): Promise<EditionData> {
  pending ??= fetch("/api/edition")
    .then((r) => (r.ok ? (r.json() as Promise<EditionData>) : Promise.reject(new Error(String(r.status)))))
    .then((data) => (resolved = data))
    .catch((error) => {
      pending = null; // let a retry try again
      throw error;
    });
  return pending;
}

export type EditionState = { status: "loading" } | { status: "error" } | { status: "ready"; data: EditionData };

export function useEdition(enabled = true) {
  const [state, setState] = useState<EditionState>(() => (resolved ? { status: "ready", data: resolved } : { status: "loading" }));
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    load()
      .then((data) => !cancelled && setState({ status: "ready", data }))
      .catch(() => !cancelled && setState({ status: "error" }));
    return () => {
      cancelled = true;
    };
  }, [enabled, attempt]);
  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((a) => a + 1);
  }, []);
  return { state, retry };
}
