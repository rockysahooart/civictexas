"use client";
// One fetch of the public impact index per page load, shared by every component that needs it. The request has no
// parameters, so it reveals nothing about what a visitor chose.
import { useCallback, useEffect, useState } from "react";
import type { BriefingIndex } from "./lenses";

let pending: Promise<BriefingIndex> | null = null;

function load(): Promise<BriefingIndex> {
  pending ??= fetch("/api/impact-index")
    .then((r) => (r.ok ? (r.json() as Promise<BriefingIndex>) : Promise.reject(new Error(String(r.status)))))
    .catch((error) => {
      pending = null; // let a retry try again
      throw error;
    });
  return pending;
}

export type IndexState = { status: "loading" } | { status: "error" } | { status: "ready"; index: BriefingIndex };

export function useBriefingIndex(enabled = true) {
  const [state, setState] = useState<IndexState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    load()
      .then((index) => !cancelled && setState({ status: "ready", index }))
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
