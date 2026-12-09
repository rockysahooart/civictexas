import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ENTRY_LOADER_DISMISS_EVENTS,
  ENTRY_LOADER_FADE_MS,
  ENTRY_LOADER_MS,
  SKIP_INTRO_COOKIE,
  skipsIntro,
} from "./entry-loader";

const SRC = join(__dirname, "..");
const read = (path: string) => readFileSync(join(SRC, path), "utf8");
const css = read("components/entry/entry-loader.css");
const component = read("components/entry/entry-loader.tsx");
const layout = read("app/layout.tsx");

describe("entry loader: every full page load", () => {
  it("is skipped only with the opt-out cookie the end-to-end suite sets", () => {
    expect(SKIP_INTRO_COOKIE).toBe("ct_skip_intro");
    for (const value of [undefined, null, "", "0"]) expect(skipsIntro(value)).toBe(false);
    expect(skipsIntro("1")).toBe(true);
  });

  it("never sets a cookie of its own, so a reload plays it again", () => {
    expect(component).not.toMatch(/document\.cookie/);
    expect(component).not.toMatch(/sessionStorage|localStorage/);
  });

  it("is rendered by the root layout unless opted out", () => {
    expect(layout).toMatch(/const skipIntro = skipsIntro\(jar\.get\(SKIP_INTRO_COOKIE\)\?\.value\);/);
    // The first thing in body, so it is painted before the page streams in under it.
    expect(layout).toMatch(/<body[^>]*>\s*\{!skipIntro && <EntryLoader \/>\}/);
  });
});

describe("entry loader: one 5 s take", () => {
  it("plays for 5 s, the mechanism and the camera once each on one clock", () => {
    expect(ENTRY_LOADER_MS).toBe(5000);
    expect(css).toMatch(/--tca-cycle: 5s;/);
    expect(css).not.toMatch(/--tca-camera|infinite;[^\n]*tca-(camera|d\d|f[ab]|marker)/);
    expect(css).toMatch(/animation: tca-camera var\(--tca-cycle\) var\(--tca-ease\) 1 both;/);
    for (const part of ["d1", "d2", "d3", "d4", "fa", "fb", "marker"])
      expect(css).toMatch(new RegExp(`animation: tca-${part} var\\(--tca-cycle\\) var\\(--tca-ease\\) 1 both;`));
    // The sweep crosses the track twice in the take.
    expect(css).toMatch(/animation: tca-sweep calc\(var\(--tca-cycle\) \/ 2\) steps\(20\) 2;/);
  });

  it("ends with a 200 ms fade at 5 s, timed in CSS, so it ends even if the script never runs", () => {
    expect(ENTRY_LOADER_FADE_MS).toBe(200);
    expect(css).toMatch(/\.tca-entry \{[^}]*animation: tca-entry-out 200ms linear 5s forwards;/);
    expect(css).toMatch(/@keyframes tca-entry-out \{ to \{ opacity: 0; visibility: hidden; \} \}/);
    expect(component).toMatch(/animationName === "tca-entry-out"/);
    expect(component).toMatch(/take\.finished\.then\(finished/);
  });

  it("can be ended at once by the reader, with a 200 ms fade", () => {
    expect(css).toMatch(/\[data-entry-loader="leaving"\] \{[^}]*transition: opacity 200ms linear;/);
    expect([...ENTRY_LOADER_DISMISS_EVENTS]).toEqual(["pointerdown", "keydown", "wheel", "touchstart"]);
    expect(component).toMatch(/for \(const type of ENTRY_LOADER_DISMISS_EVENTS\) window\.addEventListener\(type, skip,/);
  });

  it("with reduced motion, stands still and goes without a fade once the page has loaded", () => {
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toMatch(/\.tca \.tca-cam, \.tca \.tca-cam div, \.tca \.tca-sweep, \.tca \.tca-dots b \{ animation: none; \}/);
    expect(reduced).toMatch(/\.tca-entry \{ animation-duration: 0s; \}/);
    expect(reduced).toMatch(/\[data-entry-loader="leaving"\] \{ transition: none; \}/);
    expect(component).toMatch(/if \(reduce\) \{\s*pageReady\(\)\.then\(skip, skip\);/);
    expect(component).toMatch(/document\.readyState === "complete"/);
    expect(component).toMatch(/document\.fonts\?\.ready/);
  });

  it("is 30% larger than the package, 10% below 400px", () => {
    expect(css).toMatch(/--tca-scale: 1\.3;/);
    expect(css).toMatch(/\.tca \{[^}]*zoom: var\(--tca-scale\);/);
    expect(css).toMatch(/@media \(max-width: 24\.99rem\) \{ \.tca \{ --tca-scale: 1\.1; \} \}/);
  });
});

describe("entry loader: markup and accessibility", () => {
  it("is a React component, not injected HTML", () => {
    expect(component.startsWith('"use client";')).toBe(true);
    expect(component).not.toMatch(/dangerouslySetInnerHTML|innerHTML|customElements/);
  });

  it("is decoration: hidden from assistive technology and inert", () => {
    expect(component).toMatch(/<div ref=\{cover\} className="tca-entry" data-entry-loader=\{phase\} aria-hidden="true" inert>/);
    expect(component).not.toMatch(/role="(status|progressbar)"/);
    expect(component).not.toMatch(/tabIndex|<(a|button|input)\b/);
  });

  it("has no text: no status lines and no caption", () => {
    const markup = component.slice(component.indexOf("return (\n    <div ref={cover}"));
    expect(markup).not.toMatch(/>[^<>{}\s][^<>{}]*</);
    expect(css).not.toMatch(/tca-msg|tca-cap|font-size|line-height/);
  });

  it("uses cobalt only for what is active: the rail marker, the readout and the sweep", () => {
    const cobalt = [...css.matchAll(/^([^{}@\n][^{}\n]*)\{[^}]*(#254fa0|var\(--cobalt\))/gim)].map((m) => m[1].trim());
    for (const sel of cobalt) expect(sel).toMatch(/tca-m-cobalt|tca-sweep|tca-dots b|^\d+%|^[\d%, ]+$/);
    expect(css).toMatch(/\.tca-m-steel/);
    expect(component).toMatch(/tca-m-cobalt tca-marker/);
    expect(component.match(/tca-m-cobalt/g)).toHaveLength(1);
  });
});
