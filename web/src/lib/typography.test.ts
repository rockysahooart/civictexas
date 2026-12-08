// Rule (docs/design-system.md#type): TexCivic uses Inter (the system face) and
// Source Serif 4 (the Legislature's own words), self-hosted from src/fonts.
// IBM Plex Mono is used for one thing only: the three core navigation tabs
// (.folder-tab, and the phone folder bar's .folder-bar__* names).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..");
const ALLOWED_FAMILIES = ["Inter", "Source Serif 4", "IBM Plex Mono"];
const GENERIC = /^(var\(--font-[\w-]+(?:,\s*"[^"]+")?\)|"?Helvetica Neue"?|Helvetica|Arial|system-ui|sans-serif|Georgia|"Times New Roman"|serif|Menlo|Consolas|monospace)$/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(tsx?|css|svg)$/.test(name) && !name.endsWith(".test.ts") ? [path] : [];
  });
}
const sources = files(SRC).map((path) => ({ path: relative(SRC, path), text: readFileSync(path, "utf8") }));

describe("typography", () => {
  it("loads fonts only from local files, never from a font service", () => {
    for (const { path, text } of sources) {
      expect(text, path).not.toMatch(/next\/font\/google|fonts\.googleapis|fonts\.gstatic|@import\s+url\(|use\.typekit/);
    }
    const fontFiles = readdirSync(join(SRC, "fonts")).filter((f) => /\.woff2?$/.test(f));
    expect(fontFiles.length).toBeGreaterThan(0);
    for (const f of fontFiles) expect(f).toMatch(/^(inter|source-serif-4|ibm-plex-mono)-latin-/);
  });

  it("names no typeface other than Inter, Source Serif 4 and the system Helvetica for page titles", () => {
    for (const { path, text } of sources) {
      // CSS declarations and custom properties that hold a font stack.
      for (const m of text.matchAll(/(?:font-family|--font-(?:sans|serif|document|nav|title)):\s*([^;]+);/g)) {
        for (const part of m[1].split(/,(?![^(]*\))/).map((p) => p.trim())) {
          const named = part.replace(/^var\(--font-[\w-]+,\s*"([^"]+)"\)$/, "$1").replace(/^"|"$/g, "");
          if (ALLOWED_FAMILIES.includes(named)) continue;
          expect(GENERIC.test(part) || part.startsWith("var(--font-"), `${path}: ${part}`).toBe(true);
        }
      }
      // Inline styles and generated images.
      for (const m of text.matchAll(/fontFamily:\s*["'`]([^"'`]+)["'`]/g)) {
        expect(ALLOWED_FAMILIES, `${path}: ${m[1]}`).toContain(m[1]);
      }
      // SVG text set in a named face.
      expect(text, path).not.toMatch(/font-family="(?!inherit)/);
    }
  });

  it("uses the monospace face for the core navigation tabs only", () => {
    const css = readFileSync(join(SRC, "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    // Declared once, as --font-nav, and used only by the tab rules.
    expect(css.match(/--font-nav:/g)).toHaveLength(1);
    for (const m of css.matchAll(/([^{}]+)\{[^}]*var\(--font-nav\)[^}]*\}/g)) {
      for (const sel of m[1].split(",").map((x) => x.trim()).filter(Boolean))
        expect(sel, sel).toMatch(/^\.folder-(tab|bar__(current|tab))\b/);
    }
    for (const { path, text } of sources) {
      expect(text, path).not.toMatch(/\bfont-(mono|meta|typewriter)\b(?!-face)|--font-(mono|meta|typewriter):|ui-monospace/);
      if (!["app/globals.css", "app/layout.tsx", "lib/typography.test.ts"].includes(path)) expect(text, path).not.toMatch(/monospace|Plex Mono|--font-nav/);
    }
  });

  // Two weights: regular (400) for reading, medium (500) for labels and emphasis, both tokens. One exception, the
  // owner's: page titles in Helvetica Bold (700), through their own token, on the display role and nowhere else.
  it("uses weights 400 and 500 only, through the weight tokens, and 700 only for page titles", () => {
    const css = readFileSync(join(SRC, "app/globals.css"), "utf8");
    expect(css).toContain("--font-weight-regular: 400;");
    expect(css).toContain("--font-weight-medium: 500;");
    expect(css).toContain("--font-weight-title: 700;");
    expect([...css.matchAll(/var\(--font-weight-title\)/g)]).toHaveLength(1);
    expect(css).toMatch(/\.type-display,\s*\.type-title \{[^}]*font-family: var\(--font-title\);[^}]*font-weight: var\(--font-weight-title\)/);
    expect([...css.matchAll(/var\(--font-title\)/g)]).toHaveLength(1);
    for (const { path, text } of sources) {
      if (path.endsWith("opengraph-image.tsx")) continue; // a generated PNG, not interface text
      expect(text, path).not.toMatch(/\bfont-(thin|extralight|light|semibold|bold|extrabold|black)\b/);
      for (const m of text.matchAll(/font-weight:\s*([^;]+);/g)) expect(m[1], path).toMatch(/^var\(--font-weight-(regular|medium|title)\)$/);
      for (const m of text.matchAll(/fontWeight:\s*(\d+)/g)) expect([400, 500], path).toContain(Number(m[1]));
    }
  });

  // Three sizes, each a token in rem so text follows the reader's browser setting: display 60px (40px below
  // 768px, so a title's longest word fits a phone; 72px from 1440px), heading 24px, body 16px. Line height and tracking come from the
  // same tokens. Nothing else sets a size.
  it("sets type only through the three size tokens", () => {
    const css = readFileSync(join(SRC, "app/globals.css"), "utf8");
    for (const [name, rem] of [["display", "3.75rem"], ["heading", "1.5rem"], ["body", "1rem"]]) {
      expect(css).toContain(`--font-size-${name}: ${rem};`);
    }
    expect(css).not.toContain("--font-size-small");
    // 60/64, 24/32, 16/24 exactly: the larger two as rem lengths, since 64/60 and 32/24 are not exact ratios.
    expect(css).toContain("--line-height-display: 4rem;");
    // 72/76 from 1440px, still one display role, set in the same media query as the wide page margins. Bill headlines, sentences of up to
    // about 210 characters, keep 60/64 there through the same tokens.
    expect(css).toMatch(/@media \(min-width: 90rem\) \{\s*:root \{[^}]*--font-size-display: 4\.5rem;[^}]*--line-height-display: 4\.75rem;/);
    expect(css).toMatch(/@media \(min-width: 90rem\) \{ \.bill-header__headline \{ --font-size-display: 3\.75rem; --line-height-display: 4rem; \} \}/);
    expect(css).toContain("--line-height-heading: 2rem;");
    expect(css).toContain("--line-height-body: 1.5;");
    // Every bill card's headline is one role; there is no featured or brief headline size to override it.
    for (const { path, text } of sources) expect(text, path).not.toMatch(/type-headline-(lead|brief)/);
    for (const { path, text } of sources) {
      if (path.endsWith("opengraph-image.tsx")) continue;
      for (const m of text.matchAll(/line-height:\s*([^;]+);/g)) expect(m[1], path).toMatch(/^(var\(--line-height-(display|heading|body)\)|1|inherit)$/);
    }
    for (const { path, text } of sources) {
      if (path.endsWith("opengraph-image.tsx")) continue;
      for (const m of text.matchAll(/font-size:\s*([^;]+);/g)) expect(m[1], path).toMatch(/^var\(--font-size-(display|heading|body)\)$/);
      for (const m of text.matchAll(/(?<![\w-])letter-spacing:\s*([^;\]]+)[;\]]/g)) expect(m[1], path).toMatch(/^(0|inherit|var\(--tracking-(display|heading|body)\))$/);
      expect(text, path).not.toMatch(/(?<![\w-])text-(xs|sm|base|lg|small|[2-9]?xl|\[[^\]]+\])(?![\w-])/);
      expect(text, path).not.toMatch(/(?<![\w-])(leading-\[|leading-(snug|normal|relaxed|loose)\b|tracking-(tight|tighter|wide|wider|widest|\[))/);
      expect(text, path).not.toMatch(/\bclamp\(/);
    }
  });
});
