import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CABINET_TAKE_MS } from "./filing-cabinet";

const SRC = join(__dirname, "..");
const read = (path: string) => readFileSync(join(SRC, path), "utf8");
const css = read("components/edition/filing-cabinet.css");
const component = read("components/edition/filing-cabinet.tsx");
const intro = read("components/edition/front-intro.tsx");
const layout = read("app/layout.tsx");
const globals = read("app/globals.css");

describe("filing cabinet: part of the front page's introduction, not a loader", () => {
  it("is drawn by the introduction, between the date and the headline", () => {
    const date = intro.indexOf('className="front-intro__date');
    const cabinet = intro.indexOf("<FilingCabinet");
    const headline = intro.indexOf('<h1 id="front"');
    expect(date).toBeGreaterThan(0);
    expect(cabinet).toBeGreaterThan(date);
    expect(headline).toBeGreaterThan(cabinet);
  });

  it("no longer covers the page: the root layout renders no loader and reads no opt-out cookie", () => {
    expect(layout).not.toMatch(/EntryLoader|entry-loader|ct_skip_intro|SKIP_INTRO/);
    expect(css).not.toMatch(/tca-entry|position: sticky|100dvh/);
  });

  it("stores nothing", () => {
    expect(component).not.toMatch(/document\.cookie|sessionStorage|localStorage/);
  });
});

describe("filing cabinet: one 5 s take, then at rest", () => {
  it("plays for 5 s, the mechanism and the camera once each on one clock, keeping their last frame", () => {
    expect(CABINET_TAKE_MS).toBe(5000);
    expect(css).toMatch(/--tca-cycle: 5s;/);
    expect(css).not.toMatch(/infinite/);
    expect(css).toMatch(/animation: tca-camera var\(--tca-cycle\) var\(--tca-ease\) 1 both;/);
    for (const part of ["d1", "d2", "d3", "d4", "fa", "fb", "marker"])
      expect(css).toMatch(new RegExp(`animation: tca-${part} var\\(--tca-cycle\\) var\\(--tca-ease\\) 1 both;`));
    // The cabinet alone: the package's track and drawer readout are removed.
    expect(css).not.toMatch(/tca-ind|tca-track|tca-sweep|tca-dots/);
    expect(component).not.toMatch(/tca-ind|tca-track|tca-sweep|tca-dots/);
  });

  it("with reduced motion, is drawn at rest, as the take ends, and nothing moves", () => {
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toMatch(/\.tca \.tca-cam, \.tca \.tca-cam div \{ animation: none; \}/);
  });

  it("is held by the introduction's pause control", () => {
    expect(globals).toMatch(/\.front-intro\[data-paused\] \.tca \* \{ animation-play-state: paused; \}/);
    expect(intro).toMatch(/data-paused=\{paused \? "" : undefined\}/);
  });

  it("is sized by the introduction through zoom, so it stays sharp and takes its real room", () => {
    expect(css).toMatch(/\.tca \{[^}]*zoom: var\(--tca-scale, 1\);/);
    expect(globals).toMatch(/\.front-intro \{\s*--tca-scale: [\d.]+;/);
  });
});

describe("filing cabinet: markup and accessibility", () => {
  it("is a server-rendered React component with no script of its own", () => {
    expect(component).not.toMatch(/"use client"|useEffect|useState/);
    expect(component).not.toMatch(/dangerouslySetInnerHTML|innerHTML|customElements/);
  });

  it("is decoration: hidden from assistive technology, with nothing that takes focus", () => {
    expect(component).toMatch(/data-filing-cabinet="" aria-hidden="true"/);
    expect(component).not.toMatch(/role="(status|progressbar|img)"/);
    expect(component).not.toMatch(/tabIndex|<(a|button|input)\b/);
  });

  it("has no text: no status lines and no caption", () => {
    const markup = component.slice(component.indexOf("export function FilingCabinet"));
    expect(markup).not.toMatch(/>[^<>{}\s][^<>{}]*</);
    expect(css).not.toMatch(/tca-msg|tca-cap|font-size|line-height/);
  });

  it("uses cobalt only for what is active: the rail marker", () => {
    const cobalt = [...css.matchAll(/^([^{}@\n][^{}\n]*)\{[^}]*(#254fa0|var\(--cobalt\))/gim)].map((m) => m[1].trim());
    for (const sel of cobalt) expect(sel).toMatch(/tca-m-cobalt/);
    expect(css).toMatch(/\.tca-m-steel/);
    expect(component).toMatch(/tca-m-cobalt tca-marker/);
    expect(component.match(/tca-m-cobalt/g)).toHaveLength(1);
  });
});
