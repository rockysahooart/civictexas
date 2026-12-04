// Rule (docs/design-system.md#type): TexCivic uses Figma's three typefaces,
// Inter, IBM Plex Mono and Courier Prime, self-hosted from src/fonts.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..");
const ALLOWED_FAMILIES = ["Inter", "IBM Plex Mono", "Courier Prime"];
const GENERIC = /^(var\(--font-[\w-]+(?:,\s*"[^"]+")?\)|"?Helvetica Neue"?|Helvetica|Arial|system-ui|sans-serif|ui-monospace|"SF Mono"|Menlo|Consolas|"?Courier New"?|Courier|monospace)$/;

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
    for (const f of fontFiles) expect(f).toMatch(/^(inter|ibm-plex-mono|courier-prime)-latin-/);
  });

  it("names no typeface other than Inter, IBM Plex Mono and Courier Prime", () => {
    for (const { path, text } of sources) {
      // CSS declarations and custom properties that hold a font stack.
      for (const m of text.matchAll(/(?:font-family|--font-(?:sans|meta|typewriter)):\s*([^;]+);/g)) {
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

  // Figma's weights: 400-600, plus 700 for page headlines and stamps.
  it("uses weights 400–700 only", () => {
    for (const { path, text } of sources) {
      expect(text, path).not.toMatch(/\bfont-(thin|extralight|light|extrabold|black)\b/);
      for (const m of text.matchAll(/font-weight:\s*(\d+)/g)) expect(Number(m[1]), path).toBeLessThanOrEqual(700);
      for (const m of text.matchAll(/fontWeight:\s*(\d+)/g)) expect(Number(m[1]), path).toBeLessThanOrEqual(700);
    }
  });
});
