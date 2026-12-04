import { expect, test } from "@playwright/test";

// The Figma frames (Help Mode v1, page 08) set the page frame: 64px margins at
// 1440, 16px at 390; the search spans columns 1–8; the help rail starts level
// with the title; Help Mode adds only its strip and never moves the results.

const box = async (page: import("@playwright/test").Page, sel: string) => (await page.locator(sel).first().boundingBox())!;

test("directory at 1440 follows the Figma frame", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/bills?q=school+finance");
  const h1 = await box(page, "h1");
  expect(h1.x).toBe(64);
  const field = await box(page, "#q");
  const button = await box(page, 'form[role="search"] button[type="submit"]');
  expect(field.x).toBe(64);
  // Columns 1–8 of 1312px with 32px gutters end at 64 + 864.
  expect(Math.round(button.x + button.width)).toBe(928);
  expect(field.height).toBeGreaterThanOrEqual(48);
  const off = await box(page, "#results-heading");

  await page.context().addCookies([{ name: "ct_help", value: "on", url: baseURL! }]);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-help", "on");
  const strip = await box(page, ".help-strip");
  const on = await box(page, "#results-heading");
  expect(on.x).toBe(off.x);
  expect(Math.abs(on.y - off.y - strip.height)).toBeLessThanOrEqual(1);
  const rail = await box(page, 'aside[aria-label^="Help:"]:visible');
  expect(rail.x).toBeGreaterThanOrEqual(976);
  expect(Math.abs(rail.y - (await box(page, "h1")).y)).toBeLessThanOrEqual(16);
});

test("directory rows: one rule under each row, no rules around filters", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/bills");
  const details = page.locator("details").filter({ hasText: "Filters and sorting" });
  expect(await details.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("0px");
  expect(await page.locator('form[role="search"]').evaluate((el) => getComputedStyle(el).borderBottomWidth)).toBe("0px");
  const row = page.locator("ol > li").first();
  const pad = await row.evaluate((el) => getComputedStyle(el).paddingTop);
  expect(pad).toBe("14px");
});

for (const [width, margin] of [
  [390, 16],
  [768, 32],
  [1920, 256],
] as const) {
  test(`page margin at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/bills", "/bills/89R/HB2", "/legislature", "/transparency", "/about"]) {
      await page.goto(path);
      expect(Math.round((await box(page, "main")).x + Number.parseFloat(await page.locator("main").evaluate((e) => getComputedStyle(e).paddingLeft))), path).toBe(margin);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path).toBe(true);
    }
  });
}
