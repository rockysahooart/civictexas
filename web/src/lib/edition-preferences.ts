"use client";
// The front page's preferences: the parts of life and work a visitor chose, and when they last visited. Nothing is
// chosen on arrival. Choices last only as long as the page unless the visitor ticks "Remember on this device"; only
// then are they kept (localStorage) and restored on a later visit. Never in the address bar, a cookie, a request,
// analytics or a server log. No account exists.
//
// Identity choices (race and ethnicity, sex, gender identity, religion: the "identity" facet) are held to a stricter
// rule: they are kept on the device only if the visitor also ticks "Remember these too" in that category. Otherwise
// they last only as long as the page, even when the rest of the choices are remembered.
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { CHOICES, FACETS, knownChoices } from "./impact/choices";

export const EDITION_KEY = "texcivic.edition.v2";
/** Earlier stores. Their choices were kept by default rather than by the visitor's choice, so they are removed, not
 * restored. */
const RETIRED_KEYS = ["texcivic.edition.v1", "texcivic.briefing.v1"];
/** This visit's "since" date, so reloading the page doesn't reset "since your last visit". */
const SINCE_KEY = "texcivic.edition.since";
/** The identity facet's choices: kept on the device only with their own consent (rememberIdentity). */
export const IDENTITY_IDS: ReadonlySet<string> = new Set(FACETS.find((f) => f.id === "identity")?.choices.map((c) => c.id) ?? []);
export const isIdentity = (id: string) => IDENTITY_IDS.has(id);

export type EditionPrefs = {
  choices: string[];
  /** Whether to keep the choices on this device. Off unless the visitor ticks it; when off, choices last only as
   * long as the page. */
  remember: boolean;
  /** Whether identity choices are kept too. Off unless the visitor ticks it, and only with remember on. */
  rememberIdentity: boolean;
  /** The calendar day (YYYY-MM-DD, the visitor's own) of the last visit, kept only when remember is on. */
  lastVisit: string | null;
};

const EMPTY: EditionPrefs = { choices: [], remember: false, rememberIdentity: false, lastVisit: null };
const listeners = new Set<() => void>();
let memory: EditionPrefs | null = null;
let cached: { raw: string | null; value: EditionPrefs } | null = null;

export function sanitize(value: unknown): EditionPrefs {
  if (!value || typeof value !== "object") return EMPTY;
  const v = value as Partial<Record<keyof EditionPrefs, unknown>>;
  const day = typeof v.lastVisit === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.lastVisit) ? v.lastVisit : null;
  const remember = v.remember === true;
  return { choices: knownChoices(v.choices), remember, rememberIdentity: remember && v.rememberIdentity === true, lastVisit: day };
}

/** What may be written to the device: nothing unless remembered, and identity choices only with their own consent. */
export function stored(prefs: EditionPrefs): EditionPrefs | null {
  const clean = sanitize(prefs);
  if (!clean.remember) return null;
  return { ...clean, choices: clean.rememberIdentity ? clean.choices : clean.choices.filter((id) => !isIdentity(id)) };
}

function local(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null; // storage blocked: choices still work for this page
  }
}
function session(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function retire(store: Storage) {
  try {
    for (const key of RETIRED_KEYS) store.removeItem(key);
  } catch {
    // storage blocked: nothing to remove
  }
}

function read(): EditionPrefs {
  if (memory) return memory;
  const store = local();
  if (store) retire(store);
  const raw = store?.getItem(EDITION_KEY) ?? null;
  if (cached && cached.raw === raw) return cached.value;
  let value = EMPTY;
  try {
    // Only a value the visitor chose to remember is restored, and identity choices only with their own consent.
    value = (raw ? stored(JSON.parse(raw)) : null) ?? EMPTY;
  } catch {
    value = EMPTY;
  }
  cached = { raw, value };
  return value;
}

function write(next: EditionPrefs) {
  const clean = sanitize(next);
  const store = local();
  const keep = stored(clean);
  if (keep) {
    // The page keeps everything chosen; the device keeps only what may be stored. When they differ (identity choices
    // not remembered), the page reads from memory so those choices last until the page closes.
    const same = keep.choices.length === clean.choices.length;
    memory = same ? null : clean;
    try {
      store?.setItem(EDITION_KEY, JSON.stringify(keep));
    } catch {
      memory = clean;
    }
  } else {
    // Not remembered: nothing about this visit is kept on the device, not even the visit date.
    memory = { ...clean, lastVisit: null };
    store?.removeItem(EDITION_KEY);
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => e.key === EDITION_KEY && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The visitor's own calendar day. */
export const today = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The visitor's choices and functions to change them. On the server and before hydration: nothing chosen. */
export function useEditionPrefs() {
  const prefs = useSyncExternalStore(subscribe, read, () => EMPTY);
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const toggle = useCallback((id: string) => {
    const current = read();
    const has = current.choices.includes(id);
    let choices = has ? current.choices.filter((x) => x !== id) : [...current.choices, id];
    // Choosing an occupation replaces its industry (the occupation already includes it), and the reverse.
    const choice = CHOICES.get(id);
    if (!has && choice?.parent) choices = choices.filter((x) => x !== choice.parent);
    if (!has && choice && !choice.parent && choice.kind === "work")
      choices = choices.filter((x) => CHOICES.get(x)?.parent !== id);
    write({ ...current, choices });
  }, []);
  /** Replace the choices at once: a broad choice stands for several granular ones (areas.ts). */
  const setChoices = useCallback((choices: string[]) => write({ ...read(), choices: knownChoices(choices) }), []);
  // Turning "Remember on this device" off also turns off remembering identity choices.
  const setRemember = useCallback((remember: boolean) => write({ ...read(), remember, rememberIdentity: remember && read().rememberIdentity }), []);
  const setRememberIdentity = useCallback((rememberIdentity: boolean) => write({ ...read(), rememberIdentity }), []);
  // Clear all: no choices and no visit history. "Remember on this device" stays as the visitor set it.
  const reset = useCallback(() => {
    const { remember } = read();
    session()?.removeItem(SINCE_KEY);
    sinceMemo = null;
    cached = null;
    write({ choices: [], remember, rememberIdentity: read().rememberIdentity, lastVisit: null });
  }, []);
  return { prefs, hydrated, toggle, setChoices, setRemember, setRememberIdentity, reset };
}

let sinceMemo: { value: string | null } | null = null;

/** This visit's "since" day: fixed for the tab, so a reload shows the same developments. */
function readSince(): string | null {
  if (sinceMemo) return sinceMemo.value;
  const tab = session();
  const kept = tab?.getItem(SINCE_KEY);
  let value: string | null;
  if (kept !== null && kept !== undefined) {
    value = kept === "" ? null : kept;
  } else {
    const p = read();
    value = p.remember && p.lastVisit && p.lastVisit < today() ? p.lastVisit : null;
    try {
      tab?.setItem(SINCE_KEY, value ?? "");
    } catch {
      // storage blocked: the module keeps it for this page
    }
  }
  sinceMemo = { value };
  return value;
}

/**
 * The day of the previous visit, for "Developments since your last visit", and records today's visit. Only a
 * returning visitor who chose to be remembered has one.
 */
export function useLastVisit(prefs: EditionPrefs, hydrated: boolean): string | null {
  const since = useSyncExternalStore(subscribe, readSince, () => null);
  useEffect(() => {
    if (!hydrated) return;
    if (prefs.remember && prefs.choices.length > 0 && prefs.lastVisit !== today()) write({ ...read(), lastVisit: today() });
  }, [hydrated, prefs.remember, prefs.lastVisit, prefs.choices.length]);
  return since;
}
