// Rule (docs/design-system.md#wrapping): no unintended single-word lines.
// Headings and short display text balance; running text wraps "pretty".
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { keepLastWordsTogether } from "./typography";

const css = readFileSync(join(__dirname, "..", "app", "globals.css"), "utf8");

describe("wrapping rule", () => {
  it("balances headings, labels, buttons, navigation and tooltips globally", () => {
    const rule = css.match(/:where\(([^)]*)\)\s*\{\s*text-wrap:\s*balance;/);
    expect(rule).not.toBeNull();
    for (const sel of ["h1", "h2", "h3", "summary", "button", "label", "nav a", '[role="tooltip"]']) {
      expect(rule![1]).toContain(sel);
    }
  });
  it("wraps running text pretty globally", () => {
    const rule = css.match(/:where\(([^)]*)\)\s*\{\s*text-wrap:\s*pretty;/);
    expect(rule).not.toBeNull();
    for (const sel of ["p", "li", "dd", "td"]) expect(rule![1].split(/,\s*/)).toContain(sel);
  });
  it("never sets text-wrap to plain wrap", () => {
    expect(css).not.toMatch(/text-wrap:\s*(wrap|nowrap)\b/);
  });
});

describe("keepLastWordsTogether", () => {
  it("binds the last two words with a no-break space without changing the copy", () => {
    const out = keepLastWordsTogether("Relating to the regulation of short-term rentals.");
    expect(out).toBe("Relating to the regulation of short-term rentals.");
    expect(out.replace(/ /g, " ")).toBe("Relating to the regulation of short-term rentals.");
  });
  it("leaves short strings and long tails alone", () => {
    expect(keepLastWordsTogether("Became law")).toBe("Became law");
    expect(keepLastWordsTogether("one two three supercalifragilisticexpialidocious")).toBe(
      "one two three supercalifragilisticexpialidocious",
    );
  });
});
