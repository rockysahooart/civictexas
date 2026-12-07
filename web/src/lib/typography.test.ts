// Rule (docs/design-system.md#type): TexCivic uses two typefaces, Inter (the
// system face) and Source Serif 4 (the Legislature's own words), self-hosted
// from src/fonts. No monospace face may be declared or used.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..");
const ALLOWED_FAMILIES = ["Inter", "Source Serif 4"];
const GENERIC = /^(var\(--font-[\w-]+(?:,\s*"[^"]+")?\)|"?Helvetica Neue"?|Helvetica|Arial|system-ui|sans-serif|Georgia|"Times New Roman"|serif)$/;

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
    for (const f of fontFiles) expect(f).toMatch(/^(inter|source-serif-4)-latin-/);
  });

  it("names no typeface other than Inter and Source Serif 4", () => {
    for (const { path, text } of sources) {
      // CSS declarations and custom properties that hold a font stack.
      for (const m of text.matchAll(/(?:font-family|--font-(?:sans|serif|document)):\s*([^;]+);/g)) {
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

  it("uses no monospace face or mono utility anywhere", () => {
    for (const { path, text } of sources) {
      expect(text, path).not.toMatch(/\bfont-(mono|meta|typewriter)\b|--font-(mono|meta|typewriter)|monospace|ui-monospace/);
    }
  });

  // Figma's weights: 400-600, plus 700 for page headlines and stamps.
  it("uses weights 400–700 only", () => {
    for (const { path, text } of sources) {
      expect(text, path).not.toMatch(/\bfont-(thin|extralight|light|extrabold|black)\b/);
      for (const m of text.matchAll(/font-weight:\s*(\d+)/g)) expect(Number(m[1]), path).toBeLessThanOrEqual(700);
      for (const m of text.matchAll(/fontWeight:\s*(\d+)/g)) expect(Number(m[1]), path).toBeLessThanOrEqual(700);
    }
  });
});
