import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

// Rule (docs/design-system.md, "Keywords in the bill headline"): a bill page's headline sets at most two reviewed
// keywords in cobalt. Only the colour changes: the words keep the headline's face, size, weight and tracking, the
// copy is unchanged, nothing about them suggests a link, and they meet contrast on the paper at every width. No other
// heading, card or page uses the treatment.
const REVIEWED: Record<string, { headline: string; keywords: string[] }> = JSON.parse(
  readFileSync(join(process.cwd(), "src/lib/headline-keywords.json"), "utf8"),
);
// A long headline (HB 1359), the shortest (HB 1051), one with a single keyword (HB 101) and the ones other specs use.
const BILLS = ["90R/HB1359", "90R/HB1051", "90R/HB1353", "90R/HB101", "90R/SB237"];

async function readKeywords(page: Page) {
  return page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.color = "var(--cobalt)";
    document.body.append(probe);
    const cobalt = getComputedStyle(probe).color;
    probe.remove();
    const lum = (rgb: string) => {
      const [r, g, b] = rgb.match(/[\d.]+/g)!.slice(0, 3).map((v) => {
        const c = Number(v) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const backgroundOf = (el: Element | null): string => {
      for (; el; el = el.parentElement) {
        const bg = getComputedStyle(el).backgroundColor;
        if (bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") return bg;
      }
      return "rgb(255, 255, 255)";
    };
    const h1 = document.querySelector("h1.bill-header__headline")!;
    const hcs = getComputedStyle(h1);
    return {
      cobalt,
      total: document.querySelectorAll(".bill-header__keyword").length,
      text: (h1.firstChild ? [...h1.childNodes].filter((n) => !(n instanceof Element && n.classList.contains("sr-only"))) : [])
        .map((n) => n.textContent)
        .join("")
        .replace(/ /g, " "),
      marks: [...h1.querySelectorAll(".bill-header__keyword")].map((el) => {
        const cs = getComputedStyle(el);
        const fg = lum(cs.color);
        const bg = lum(backgroundOf(el));
        return {
          text: el.textContent,
          tag: el.tagName,
          color: cs.color,
          decoration: cs.textDecorationLine,
          cursor: cs.cursor,
          inLink: !!el.closest("a, button"),
          same: cs.fontFamily === hcs.fontFamily && cs.fontSize === hcs.fontSize && cs.fontWeight === hcs.fontWeight &&
            cs.letterSpacing === hcs.letterSpacing && cs.lineHeight === hcs.lineHeight && cs.fontStyle === hcs.fontStyle,
          contrast: (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05),
        };
      }),
    };
  });
}

for (const width of [390, 1440, 2560]) {
  test(`bill headline keywords at ${width}px: at most two, cobalt, colour only, not a link`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const key of BILLS) {
      const entry = REVIEWED[key];
      expect(entry, key).toBeTruthy();
      await page.goto(`/bills/${key}`);
      await expect(page.locator("h1.bill-header__headline")).toBeVisible();
      const r = await readKeywords(page);
      // The copy is the reviewed headline, word for word.
      expect(r.text, key).toBe(entry.headline);
      // Only in the headline, at most two, and exactly the reviewed words.
      expect(r.total, key).toBe(r.marks.length);
      expect(r.marks.length, key).toBeLessThanOrEqual(2);
      expect(r.marks.map((m) => m.text).sort(), key).toEqual([...entry.keywords].sort());
      for (const m of r.marks) {
        expect(m.tag, key).toBe("SPAN");
        expect(m.color, key).toBe(r.cobalt);
        expect(m.decoration, key).toBe("none");
        expect(m.cursor, key).not.toBe("pointer");
        expect(m.inLink, key).toBe(false);
        expect(m.same, `${key}: keyword keeps the headline's type`).toBe(true);
        expect(m.contrast, key).toBeGreaterThanOrEqual(4.5);
      }
      // Hovering a keyword changes nothing.
      if (r.marks.length) {
        await page.locator(".bill-header__keyword").first().hover();
        const after = await readKeywords(page);
        expect(after.marks[0].color).toBe(r.cobalt);
        expect(after.marks[0].decoration).toBe("none");
      }
    }
  });
}

test("the reviewed list marks keywords on these bills, so the treatment is exercised", () => {
  for (const key of BILLS) expect(REVIEWED[key].keywords.length, key).toBeGreaterThan(0);
});

test("no other page, card, preview or list uses the keyword treatment", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ["/", "/bills", "/bills?preview=90R-HB1359", "/bills?q=school+finance", "/calendar", "/awaiting-impact-analysis"]) {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator(".bill-header__keyword"), path).toHaveCount(0);
  }
});
