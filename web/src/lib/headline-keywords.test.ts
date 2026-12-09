// Rule (docs/design-system.md, "Keywords in the bill headline"): a bill page's headline may set at most two
// reviewed keywords in cobalt, never a generic word, and nothing else on the site uses the treatment.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { GENERIC_WORDS, MAX_KEYWORDS, REVIEWED, headlineKeywords, markKeywords, wholeWord } from "./headline-keywords";

const SRC = join(__dirname, "..");
const NBSP = " ";

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(tsx?|css)$/.test(name) && !name.endsWith(".test.ts") ? [path] : [];
  });
}

describe("reviewed headline keywords", () => {
  const entries = Object.entries(REVIEWED);

  it("covers the bills and is keyed by session and slug", () => {
    expect(entries.length).toBeGreaterThan(500);
    for (const [key] of entries) expect(key).toMatch(/^\d{2,3}(?:R|\d)\/(?:HB|SB|HJR|SJR|HCR|SCR|HR|SR)\d+$/);
  });

  it("marks at most two words a headline, each one word, specific, and in the headline as a whole word", () => {
    for (const [key, { headline, keywords }] of entries) {
      expect(keywords.length, key).toBeLessThanOrEqual(MAX_KEYWORDS);
      expect(new Set(keywords).size, key).toBe(keywords.length);
      for (const word of keywords) {
        expect(word, key).toMatch(/^\S+$/);
        expect(GENERIC_WORDS.has(word.toLowerCase()), `${key}: "${word}" is generic`).toBe(false);
        expect(wholeWord(word).test(headline), `${key}: "${word}"`).toBe(true);
      }
    }
  });

  it("never marks the generic words the rule names", () => {
    for (const word of ["bill", "would", "Texas", "change", "rules"]) expect(GENERIC_WORDS.has(word.toLowerCase())).toBe(true);
  });
});

describe("markKeywords", () => {
  it("marks each keyword's first whole-word occurrence and keeps the text exactly", () => {
    const text = `This bill would let Texas cities set up rent control for people 75 years of age or${NBSP}older`;
    const parts = markKeywords(text, ["rent", "control"]);
    expect(parts.map((p) => p.text).join("")).toBe(text);
    expect(parts.filter((p) => p.keyword).map((p) => p.text)).toEqual(["rent", "control"]);
  });

  it("does not match inside a longer word or a hyphenated compound", () => {
    expect(markKeywords("This bill would cap rates for capital projects", ["capital"]).filter((p) => p.keyword)).toHaveLength(1);
    expect(markKeywords("This bill would expand out-of-network care", ["network"]).some((p) => p.keyword)).toBe(false);
  });

  it("marks a last word joined by the no-break space", () => {
    const parts = markKeywords(`This bill would raise the minimum${NBSP}wage`, ["wage"]);
    expect(parts.at(-1)).toEqual({ text: "wage", keyword: true });
  });

  it("marks no more than two words, even if given more", () => {
    expect(markKeywords("one two three four", ["one", "two", "three"]).filter((p) => p.keyword)).toHaveLength(2);
  });

  it("marks nothing when the headline changed since review", () => {
    const [key, entry] = Object.entries(REVIEWED).find(([, e]) => e.keywords.length > 0)!;
    expect(headlineKeywords(key, entry.headline)).toEqual(entry.keywords);
    expect(headlineKeywords(key, `${entry.headline} (revised)`)).toEqual([]);
    expect(headlineKeywords("00R/HB0", entry.headline)).toEqual([]);
  });
});

describe("only the bill page headline uses the treatment", () => {
  const sources = files(SRC).map((path) => ({ path: relative(SRC, path), text: readFileSync(path, "utf8") }));

  it("is applied in the bill page alone, inside its h1", () => {
    const users = sources.filter((s) => /\bmarkKeywords\(|bill-header__keyword/.test(s.text)).map((s) => s.path).sort();
    expect(users).toEqual(["app/bills/[session]/[billId]/page.tsx", "app/globals.css", "lib/headline-keywords.ts"]);
    const page = sources.find((s) => s.path === "app/bills/[session]/[billId]/page.tsx")!.text;
    expect(page).toMatch(/<h1 className="type-display bill-header__headline">\s*\{\/\*[^]*?\*\/\}\s*\{markKeywords\(/);
  });

  it("is cobalt, with nothing that makes it look like a link", () => {
    const css = sources.find((s) => s.path === "app/globals.css")!.text.replace(/\/\*[^]*?\*\//g, "");
    const rules = [...css.matchAll(/([^{}]*\.bill-header__keyword[^{}]*)\{([^}]*)\}/g)];
    expect(rules).toHaveLength(1);
    const [, selector, body] = rules[0];
    expect(selector.trim()).toBe(".bill-header__keyword");
    expect(body).toMatch(/color:\s*var\(--cobalt\)/);
    expect(body).toMatch(/text-decoration:\s*none/);
    expect(body).not.toMatch(/cursor:\s*pointer|font-(?:size|weight)|letter-spacing|background|border|padding|margin/);
  });
});
