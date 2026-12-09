import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ENTRY_COOKIE,
  ENTRY_LOADER_DISMISS_EVENTS,
  ENTRY_LOADER_FADE_MS,
  ENTRY_LOADER_MAX_MS,
  ENTRY_LOADER_MESSAGES,
  hasEntered,
  remainingMs,
  serializeEntryCookie,
} from "./entry-loader";

const SRC = join(__dirname, "..");
const read = (path: string) => readFileSync(join(SRC, path), "utf8");
const css = read("components/entry/entry-loader.css");
const component = read("components/entry/entry-loader.tsx");
const layout = read("app/layout.tsx");

describe("entry loader: first arrival", () => {
  it("counts a visitor as arrived only with the cookie set", () => {
    expect(hasEntered(undefined)).toBe(false);
    expect(hasEntered(null)).toBe(false);
    expect(hasEntered("")).toBe(false);
    expect(hasEntered("0")).toBe(false);
    expect(hasEntered("1")).toBe(true);
  });

  it("remembers it for the browser session only, in a first-party cookie", () => {
    const cookie = serializeEntryCookie(false);
    expect(cookie).toBe(`${ENTRY_COOKIE}=1; Path=/; SameSite=Lax`);
    expect(cookie).not.toMatch(/Max-Age|Expires/i);
    expect(serializeEntryCookie(true)).toBe(`${ENTRY_COOKIE}=1; Path=/; SameSite=Lax; Secure`);
  });

  it("is rendered by the root layout only when the cookie is absent", () => {
    expect(layout).toMatch(/const entered = hasEntered\(jar\.get\(ENTRY_COOKIE\)\?\.value\);/);
    expect(layout).toMatch(/\{!entered && <EntryLoader \/>\}/);
    // The first thing in body, so it is painted before the page streams in under it.
    expect(layout).toMatch(/<body[^>]*>\s*\{!entered && <EntryLoader \/>\}/);
  });
});

describe("entry loader: never holds the page back", () => {
  it("stays at most one 8 s mechanism cycle from the start of the navigation", () => {
    expect(ENTRY_LOADER_MAX_MS).toBe(8000);
    expect(remainingMs(0)).toBe(8000);
    expect(remainingMs(1200)).toBe(6800);
    expect(remainingMs(8000)).toBe(0);
    expect(remainingMs(12_000)).toBe(0);
    expect(remainingMs(Number.NaN)).toBe(8000);
    expect(remainingMs(-5)).toBe(8000);
  });

  it("keeps the same limit in CSS, so it goes even if the script never runs", () => {
    expect(css).toMatch(/--tca-cycle: 8s;/);
    expect(css).toMatch(/\.tca-entry \{[^}]*animation: tca-entry-limit 0s linear 8s forwards;/);
    expect(css).toMatch(/@keyframes tca-entry-limit \{ to \{ opacity: 0; visibility: hidden; \} \}/);
  });

  it("fades out in 200 ms, and not at all with reduced motion", () => {
    expect(ENTRY_LOADER_FADE_MS).toBe(200);
    expect(css).toMatch(/\[data-entry-loader="leaving"\] \{[^}]*transition: opacity 200ms linear;/);
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toMatch(/\[data-entry-loader="leaving"\] \{ transition: none; \}/);
    expect(reduced).toMatch(/\.tca \.tca-cam, \.tca \.tca-cam div, \.tca \.tca-sweep, \.tca \.tca-dots b \{ animation: none; \}/);
  });

  it("goes when the page is ready or the reader does anything", () => {
    expect(component).toMatch(/document\.readyState === "complete"/);
    expect(component).toMatch(/document\.fonts\?\.ready/);
    expect([...ENTRY_LOADER_DISMISS_EVENTS]).toEqual(["pointerdown", "keydown", "wheel", "touchstart"]);
    expect(component).toMatch(/for \(const type of ENTRY_LOADER_DISMISS_EVENTS\) window\.addEventListener\(type, end,/);
  });
});

describe("entry loader: markup and accessibility", () => {
  it("is a React component, not injected HTML", () => {
    expect(component.startsWith('"use client";')).toBe(true);
    expect(component).not.toMatch(/dangerouslySetInnerHTML|innerHTML|customElements/);
  });

  it("is decoration: hidden from assistive technology and inert", () => {
    expect(component).toMatch(/<div className="tca-entry" data-entry-loader=\{phase\} aria-hidden="true" inert>/);
    expect(component).not.toMatch(/role="(status|progressbar)"/);
    expect(component).not.toMatch(/tabIndex|<(a|button|input)\b/);
  });

  it("keeps the package's four status lines, short enough for one line", () => {
    expect(ENTRY_LOADER_MESSAGES).toHaveLength(4);
    for (const m of ENTRY_LOADER_MESSAGES) expect(m.length).toBeLessThanOrEqual(32);
  });

  it("uses cobalt only for what is active: the rail marker, the readout and the sweep", () => {
    const cobalt = [...css.matchAll(/^([^{}@\n][^{}\n]*)\{[^}]*(#254fa0|var\(--cobalt\))/gim)].map((m) => m[1].trim());
    for (const sel of cobalt) expect(sel).toMatch(/tca-m-cobalt|tca-sweep|tca-dots b|^\d+%|^[\d%, ]+$/);
    expect(css).toMatch(/\.tca-m-steel/);
    expect(component).toMatch(/tca-m-cobalt tca-marker/);
    expect(component.match(/tca-m-cobalt/g)).toHaveLength(1);
  });
});
