import { expect, test } from "@playwright/test";

// Every bill page uses one composition, whatever its status, summary or length;
// Help Mode slips sit in the margin on desktop and never move the reading text.
const BILLS = ["/bills/90R/HB1353", "/bills/89R/HB2", "/bills/90R/HJR83"];
const ORDER = ["meaning", "impact", "status", "involved", "record"];

for (const href of BILLS) {
  test(`${href}: same sections in the same order`, async ({ page }) => {
    await page.goto(href);
    const ids = await page.locator("section.doc-section").evaluateAll((els) => els.map((e) => e.id));
    expect(ids).toEqual(ORDER);
    // Whitespace separates the primary sections: no rules or boxes around them.
    for (const id of ORDER.slice(0, 4)) {
      const border = await page.locator(`#${id}`).evaluate((el) => getComputedStyle(el).borderTopWidth);
      expect(border, id).toBe("0px");
    }
  });
}

for (const width of [1440, 1920]) {
  test(`desktop ${width}px: help slips sit in the margin and the text doesn't move`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/bills/89R/HB2");
    const body = page.locator("#status .doc-section__body");
    await expect(body).toBeVisible();
    const off = (await body.boundingBox())!;
    await page.context().addCookies([{ name: "ct_help", value: "on", url: baseURL! }]);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-help", "on");
    await expect(body).toBeVisible();
    const on = (await body.boundingBox())!;
    expect(on.x).toBe(off.x);
    expect(on.width).toBe(off.width);
    expect(on.height).toBe(off.height);
    const note = (await page.locator("#status").getByRole("complementary", { name: /Help:/ }).first().boundingBox())!;
    expect(note.x).toBeGreaterThanOrEqual(on.x + on.width);
    await expect(page.getByText(/^Help Mode is on\./)).toBeVisible();
  });
}

test("mobile: help slips sit under the heading of what they explain", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.context().addCookies([{ name: "ct_help", value: "on", url: baseURL! }]);
  await page.goto("/bills/89R/HB2");
  // The record streams in after the loading state; measure once it has.
  await expect(page.locator("#status-heading")).toBeVisible();
  const heading = (await page.locator("#status-heading").boundingBox())!;
  const note = (await page.locator("#status").getByRole("complementary", { name: /Help:/ }).first().boundingBox())!;
  const body = (await page.locator("#status .doc-section__body").boundingBox())!;
  expect(note.y).toBeGreaterThan(heading.y);
  expect(note.y).toBeLessThan(body.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

// The headline is the page's title: it runs across the grid (capped on very wide screens so a line stays near 55
// characters), balanced and never truncated, in Helvetica Bold at 60/64 from tablet up and 72/76 from 1440px. The deck under it keeps its reading width; the
// identifier line, headline, deck and section navigation share one left edge; the facts box sits under the headline,
// beside the deck. HB 1359 has one of the longer headlines (about 150 characters), HB 1051 the shortest (44).
for (const width of [390, 768, 1024, 1280, 1440, 1920, 2560, 3440]) {
  test(`bill headline across the grid at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const href of ["/bills/90R/HB1359", "/bills/90R/SB237", "/bills/90R/HB1051"]) {
      await page.goto(href);
      const h1 = page.locator("h1.bill-header__headline");
      await expect(h1).toBeVisible();
      const r = await page.evaluate(() => {
        const rect = (el: Element | null) => el!.getBoundingClientRect();
        const h = document.querySelector("h1")!;
        const cs = getComputedStyle(h);
        const main = document.querySelector("main")!;
        const mcs = getComputedStyle(main);
        const navFirst = document.querySelector('nav[aria-label="Sections of this record"] li a')!;
        const deck = document.querySelector(".bill-header .type-lede");
        return {
          fontSize: cs.fontSize,
          lineHeight: cs.lineHeight,
          weight: cs.fontWeight,
          wrap: cs.textWrap,
          overflow: cs.textOverflow,
          // Nothing hides part of it: no clipping, no line clamp, no ellipsis.
          clipped: cs.overflow !== "visible" || cs.webkitLineClamp !== "none" || /…$/.test(h.innerText.trim()),
          lines: Math.round(rect(h).height / parseFloat(cs.lineHeight)),
          left: rect(h).left,
          width: rect(h).width,
          content: rect(main).width - parseFloat(mcs.paddingLeft) - parseFloat(mcs.paddingRight),
          meta: rect(document.querySelector(".bill-header__title > p")).left,
          deck: deck ? { left: rect(deck).left, width: rect(deck).width } : null,
          nav: rect(navFirst).left,
          headBottom: rect(h).bottom,
          factsTop: rect(document.querySelector(".bill-facts")).top,
          scroll: document.documentElement.scrollWidth - innerWidth,
        };
      });
      const at = `${href} at ${width}px`;
      expect(r.fontSize, at).toBe(width < 768 ? "40px" : width < 1440 ? "60px" : "72px");
      expect(r.lineHeight, at).toBe(width < 768 ? "44px" : width < 1440 ? "64px" : "76px");
      expect(r.weight, at).toBe("700"); // Helvetica Bold, the page title's face
      expect(r.wrap, at).toBe("balance");
      expect(r.overflow, at).not.toBe("ellipsis");
      expect(r.clipped, at).toBe(false);
      expect(r.scroll, at).toBe(0);
      for (const x of [r.meta, r.deck?.left ?? r.left, r.nav]) expect(Math.abs(x - r.left), at).toBeLessThanOrEqual(1);
      expect(r.factsTop, at).toBeGreaterThan(r.headBottom);
      if (width >= 1024) {
        // Across the grid: all of it up to 2079px; from 2080px ten columns, from 2800px eight.
        const share = width >= 2800 ? 8 / 12 : width >= 2080 ? 10 / 12 : 1;
        expect(r.width / r.content, at).toBeGreaterThanOrEqual(share - 0.03);
        expect(r.width / r.content, at).toBeLessThanOrEqual(share + 0.001);
        // The deck keeps its reading width, narrower than the headline.
        if (r.deck) expect(r.deck.width, at).toBeLessThan(r.width);
      }
      if (width >= 1440) expect(r.lines, at).toBeLessThanOrEqual(4);
      if (width >= 1920) expect(r.lines, at).toBeLessThanOrEqual(3);
    }
  });
}
