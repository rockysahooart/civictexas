import { expect, test } from "@playwright/test";

// Permanent rule (docs/design-system.md#wrapping): no multiline text block ends
// with a single word alone on its last line. Audits every page template at
// phone, tablet, desktop and ultrawide widths, Help Mode on and off.
const PAGES = ["/", "/awaiting-impact-analysis", "/bills", "/bills?q=school+finance", "/bills/89R/HB2", "/bills/90R/HB1353", "/legislature", "/transparency", "/about", "/no-such-page"];
const WIDTHS = [390, 768, 1440, 1920];

async function orphans(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    // Group every visible word by the block that lays it out (the nearest
    // ancestor that isn't display: inline, or inline-block like KeepTogether's
    // tail, which sits on its parent's lines), then look at each block's last line.
    const blockOf = (el: Element | null) => {
      while (el && el !== document.body && ["inline", "contents", "inline-block"].includes(getComputedStyle(el).display)) el = el.parentElement;
      return el;
    };
    const blocks = new Map<Element, { top: number; text: string }[]>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const parent = n.parentElement;
      if (!parent || parent.closest("script, style, svg, code, pre, .sr-only, [aria-hidden=true], [hidden], nextjs-portal")) continue;
      const block = blockOf(parent);
      if (!block) continue;
      const ws = getComputedStyle(block).whiteSpace;
      if (ws === "nowrap" || ws === "pre") continue;
      const text = n.textContent ?? "";
      const re = /[^\s]+/g;
      for (let m = re.exec(text); m; m = re.exec(text)) {
        const r = document.createRange();
        r.setStart(n, m.index);
        r.setEnd(n, m.index + m[0].length);
        const rect = r.getClientRects()[0];
        if (!rect || rect.width === 0) continue;
        const list = blocks.get(block) ?? [];
        list.push({ top: Math.round(rect.top), text: m[0] });
        blocks.set(block, list);
      }
    }
    const out: string[] = [];
    for (const [block, words] of blocks) {
      if (words.length < 4) continue;
      const lines: { top: number; words: string[] }[] = [];
      for (const w of words) {
        const line = lines.find((l) => Math.abs(l.top - w.top) < 4);
        if (line) line.words.push(w.text);
        else lines.push({ top: w.top, words: [w.text] });
      }
      if (lines.length < 2) continue;
      const last = lines.sort((x, y) => x.top - y.top).at(-1)!.words;
      // A lone word that is only punctuation or a symbol is not an orphan of copy.
      if (last.length === 1 && /[A-Za-z0-9]{2,}/.test(last[0])) {
        out.push(`${block.tagName.toLowerCase()}: “…${words.slice(-4).map((w) => w.text).join(" ")}”`);
      }
    }
    return out;
  });
}

for (const width of WIDTHS) {
  test.describe(`no single-word last lines at ${width}px`, () => {
    test.use({ viewport: { width, height: 1000 } });
    for (const path of PAGES) {
      test(path, async ({ page }) => {
        await page.goto(path, { waitUntil: "networkidle" });
        await page.evaluate(() => document.fonts.ready);
        expect(await orphans(page), `${path} at ${width}px`).toEqual([]);
      });
    }
  });
}
