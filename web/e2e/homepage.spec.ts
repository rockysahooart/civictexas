import { expect, test } from "@playwright/test";

// The front page: the introduction, or in its place For you (categories and circumstances, the bills they find
// beside them from desktop up; front-stage.tsx), then "What's happening in Texas", the dates ahead and search one step
// down. Phones and tablets keep one left edge; from 1024 every section after For you shares two, the categories' and
// the reading area's, and the introduction is one composition centred in the page (the owner's choice, Dec 9, 2026;
// headline.spec.ts).
const SIDE = ["#front", "#your-edition-heading", ".discover__cat-head", "#texas-heading", "#taking-effect-heading", "#utilities-heading"];
const READING = ["#texas .split__main", ".discover__results"];

for (const width of [390, 768, 1280, 1920]) {
  test(`front page sections share the grid's edges at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    // Bills appear only once something is chosen: one is remembered, so their list is there to measure.
    await page.addInitScript(() => localStorage.setItem("texcivic.edition.v2", JSON.stringify({ choices: ["renter"], remember: true })));
    // The introduction (stage 1) on phones and tablets shares the left edge of the sections below it.
    const x = async (s: string) => Math.round((await page.locator(s).first().boundingBox())!.x);
    await page.goto("/");
    await expect(page.locator("#texas article").first()).toBeVisible();
    if (width < 1024) expect(await x("#front")).toBe(await x("#texas-heading"));
    // The remembered choice's bills, by stage 2's action.
    await page.goto("/#your-edition");
    await page.locator("#your-edition").getByRole("button", { name: /^View \d[\d,]* relevant bills?$/ }).click();
    await expect(page.locator(".discover__results .preview").first()).toBeVisible();
    const side = SIDE.slice(1);
    const left = await x(side[0]);
    for (const s of side) expect(await x(s), s).toBe(left);
    const reading = width >= 1024 ? await x("#taking-effect .split__main") : left;
    if (width >= 1024) expect(reading).toBeGreaterThan(left);
    for (const s of READING) expect(await x(s), s).toBe(reading);
    // The later sections' text starts on the reading area's line too.
    if (width >= 1024) expect(await x("#taking-effect .split__main")).toBe(reading);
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
      // The official title is under "More details".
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
