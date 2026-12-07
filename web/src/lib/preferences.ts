"use client";
// Briefing preferences: the circumstances and professions a visitor chose. They live only in this browser
// (localStorage), never in the address bar, a cookie, a request, analytics or a server log. No account exists.
import { useCallback, useSyncExternalStore } from "react";
import { LENS_BY_ID, type LensKind } from "./impact/lenses";

export const PREFERENCES_KEY = "texcivic.briefing.v1";

export type Preferences = {
  circumstances: string[];
  professions: string[];
  /** Whether to keep the choices on this device. When false they last only until the page is closed. */
  remember: boolean;
};

const EMPTY: Preferences = { circumstances: [], professions: [], remember: true };
const listeners = new Set<() => void>();
let memory: Preferences | null = null; // choices kept for this page only, when "remember" is off
let cached: { raw: string | null; value: Preferences } | null = null;

/** Keep only known ids, so a stale or tampered value can never select something that doesn't exist. */
export function sanitize(value: unknown): Preferences {
  if (!value || typeof value !== "object") return EMPTY;
  const v = value as Partial<Record<keyof Preferences, unknown>>;
  const pick = (kind: LensKind, list: unknown) =>
    Array.isArray(list) ? [...new Set(list.filter((x): x is string => typeof x === "string" && LENS_BY_ID[kind].has(x)))] : [];
  return {
    circumstances: pick("circumstances", v.circumstances),
    professions: pick("professions", v.professions),
    remember: v.remember !== false,
  };
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null; // storage blocked: choices still work for this page
  }
}

function read(): Preferences {
  if (memory) return memory;
  const raw = storage()?.getItem(PREFERENCES_KEY) ?? null;
  if (cached && cached.raw === raw) return cached.value;
  let value = EMPTY;
  try {
    value = raw ? sanitize(JSON.parse(raw)) : EMPTY;
  } catch {
    value = EMPTY;
  }
  cached = { raw, value };
  return value;
}

function write(next: Preferences) {
  const clean = sanitize(next);
  const store = storage();
  if (clean.remember) {
    memory = null;
    try {
      store?.setItem(PREFERENCES_KEY, JSON.stringify(clean));
    } catch {
      memory = clean;
    }
  } else {
    memory = clean;
    store?.removeItem(PREFERENCES_KEY);
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => e.key === PREFERENCES_KEY && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The visitor's choices, and functions to change them. On the server and before hydration: nothing chosen. */
export function usePreferences() {
  const prefs = useSyncExternalStore(subscribe, read, () => EMPTY);
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const set = useCallback((kind: LensKind, ids: string[]) => write({ ...read(), [kind]: ids }), []);
  const toggle = useCallback((kind: LensKind, id: string) => {
    const current = read()[kind];
    write({ ...read(), [kind]: current.includes(id) ? current.filter((x) => x !== id) : [...current, id] });
  }, []);
  const setRemember = useCallback((remember: boolean) => write({ ...read(), remember }), []);
  const clear = useCallback(() => {
    memory = null;
    storage()?.removeItem(PREFERENCES_KEY);
    cached = null;
    listeners.forEach((l) => l());
  }, []);
  return { prefs, hydrated, set, toggle, setRemember, clear };
}

/** Choose one item and go to its briefing. Used by the starting points on the overview page. */
export function preselect(kind: LensKind, id: string) {
  const current = read();
  if (!current[kind].includes(id)) write({ ...current, [kind]: [...current[kind], id] });
}
