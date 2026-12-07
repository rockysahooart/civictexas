import { expect, test } from "@playwright/test";

// The front page as an edition: the headline, the reader's edition (choices first), "What's changing in Texas"
// for everyone, the calendar, and the register and search one step down. Every section shares the page's left edge,
// except that on desktop the bills chosen for the reader sit in the columns beside the interests.
const SECTIONS = ["#front", "#your-edition-heading", "#texas-heading", "#taking-effect-heading", "#utilities-heading"];

for (const width of [390, 768, 1280, 1920]) {
  test(`front page sections share one left edge at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.locator("#texas article").first()).toBeVisible();
    const lefts = await Promise.all(SECTIONS.map(async (s) => Math.round((await page.locator(s).boundingBox())!.x)));
    const desktop = width >= 1024;
    for (const [i, x] of lefts.entries()) {
      if (desktop && SECTIONS[i] === "#texas-heading") {
        const rail = (await page.locator("#your-edition").boundingBox())!;
        expect(x, SECTIONS[i]).toBeGreaterThan(rail.x + rail.width);
      } else expect(x, SECTIONS[i]).toBe(lefts[0]);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBe(0);
  });
}

test("hierarchy: a story leads with what could change, then who, then status and identifier, then the source", async ({ page }) => {
  await page.goto("/");
  const story = page.locator("#texas article").first();
  const order = await story.evaluate((el) => {
    const y = (sel: string) => el.querySelector(sel)?.getBoundingClientRect().top ?? -1;
    return {
      headline: y("h3"),
      who: y(".story__who, .why-for-you"),
      status: y(".story__status"),
      // The official title and Texas Legislature Online link are under "Details".
      source: y("details.disclosure"),
    };
  });
  await expect(story.locator('details.disclosure a[rel="external"]')).toHaveAttribute("href", /capitol\.texas\.gov/);
  expect(order.headline).toBeGreaterThanOrEqual(0);
  expect(order.who).toBeGreaterThan(order.headline);
  expect(order.status).toBeGreaterThan(order.who);
  expect(order.source).toBeGreaterThan(order.status);
  // Plain language first: the headline isn't the official caption.
  const headline = await story.locator("h3").innerText();
  expect(headline).not.toMatch(/^Relating to/);
});

test("search and the register are one step down; Help Mode doesn't grow the headline", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const front = page.locator('section[aria-labelledby="front"]');
  await expect(front.getByRole("search")).toHaveCount(0);
  expect((await page.locator("#home-q").boundingBox())!.y).toBeGreaterThan((await page.locator("#texas").boundingBox())!.y);
  await expect(page.locator("#find").getByRole("link", { name: "All bills", exact: true })).toHaveAttribute("href", "/bills");
  const off = (await front.boundingBox())!.height;
  await page.context().addCookies([{ name: "ct_help", value: "on", url: baseURL! }]);
  await page.reload();
  expect((await front.boundingBox())!.height).toBe(off);
});
