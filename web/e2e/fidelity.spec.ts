import { expect, test } from "@playwright/test";

// A02 · Public Records Office sets the page frame: 64px margins at 1440, 20px at
// 390; the search request sheet spans columns 1–5, the same as the list of bills; the help rail starts level
// with the title; Help Mode adds only its strip and never moves the results.

const box = async (page: import("@playwright/test").Page, sel: string) => (await page.locator(sel).first().boundingBox())!;

test("directory at 1440 follows the Figma frame", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/bills?q=school+finance");
  // The results stream in after the masthead: measure once the page's content has arrived.
  await expect(page.locator("#results-heading")).toBeVisible();
  const h1 = await box(page, "h1");
  expect(h1.x).toBe(64);
  const sheet = await box(page, 'form[role="search"]');
  const field = await box(page, "#q");
  const button = await box(page, 'form[role="search"] button[type="submit"]');
  // Columns 1–5 of 1312px with 32px gutters end at 64 + 528. The search request
  // is open (no box), so the field and button sit on the column edges.
  expect(sheet.x).toBe(64);
  expect(Math.round(sheet.x + sheet.width)).toBe(592);
  expect(field.x).toBe(64);
  expect(Math.round(button.x + button.width)).toBe(592);
  expect(field.height).toBeGreaterThanOrEqual(48);
  const off = await box(page, "#results-heading");

  await page.context().addCookies([{ name: "ct_help", value: "on", url: baseURL! }]);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-help", "on");
  await expect(page.locator("#results-heading")).toBeVisible();
  const strip = await box(page, ".help-strip");
  const on = await box(page, "#results-heading");
  expect(on.x).toBe(off.x);
  expect(Math.abs(on.y - off.y - strip.height)).toBeLessThanOrEqual(1);
  const rail = await box(page, 'aside[aria-label^="Help:"]:visible');
  expect(rail.x).toBeGreaterThanOrEqual(976);
  expect(Math.abs(rail.y - (await box(page, "main header")).y)).toBeLessThanOrEqual(16);
});

test("directory: the search request is open, with no box; its two disclosures are hairline rows; bills are cards", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/bills");
  // The hairline is on the filters' row as a whole: a disclosure from desktop, a sheet's row on phones (sheet.tsx).
  const details = page.getByTestId("bill-filters");
  expect(await details.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("1px");
  const form = await page.locator('form[role="search"]').evaluate((el) => {
    const cs = getComputedStyle(el);
    return [cs.borderTopWidth, cs.borderBottomWidth, cs.backgroundColor];
  });
  expect(form).toEqual(["0px", "0px", "rgba(0, 0, 0, 0)"]);
  const row = page.locator("ol > li").first();
  const pad = await row.evaluate((el) => getComputedStyle(el).paddingTop);
  expect(pad).toBe("20px"); // a card's padding, on the 4px baseline
});

for (const [width, margin] of [
  [390, 20],
  [768, 32],
  [1920, 88],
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

// Design rule: no decorative accent bars, thick side borders or colored strips.
// Allowed: focus outlines, the current-link underline, status stamps, timeline
// and data-visualization marks, dashed missing-data outlines, 1px rules, and
// A02's full-width 2px ink rule over a ledger register ([data-register]), a section
// heading (.section-head) or a part label (.part-bar). Those are horizontal rules
// across the whole column, always ink, never a colored or vertical strip.
for (const help of ["off", "on"] as const) {
  test(`no accent bars, Help Mode ${help}`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.context().addCookies([{ name: "ct_help", value: help, url: baseURL! }]);
    for (const path of ["/", "/bills?q=school+finance", "/bills/89R/HB2", "/bills/90R/HB1353", "/legislature", "/transparency", "/about"]) {
      await page.goto(path);
      const offenders = await page.evaluate(() =>
        [...document.querySelectorAll("body *")]
          .filter((el) => {
            if (el.closest("figure, svg, [data-viz], [data-register], nav[aria-label='Main']")) return false;
            if (el.matches(".section-head, .part-bar")) return false;
            const cs = getComputedStyle(el);
            if (cs.display === "none" || cs.visibility === "hidden") return false;
            const w = (side: string) => Number.parseFloat(cs.getPropertyValue(`border-${side}-width`)) || 0;
            const s = (side: string) => cs.getPropertyValue(`border-${side}-style`);
            const thickSide = (["left", "right"] as const).some((d) => s(d) !== "none" && w(d) > 1.5 && w(d) !== w(d === "left" ? "right" : "left"));
            const strip = s("top") !== "none" && w("top") >= 2 && w("bottom") === 0 && w("left") === 0;
            return thickSide || strip;
          })
          .map((el) => `${el.tagName}.${(el.getAttribute("class") || "").slice(0, 60)}`),
      );
      expect(offenders, path).toEqual([]);
    }
  });
}

// A02 header: 67px on phones, 70px from 1280; it stays at the top while reading
// so Help Mode is always in reach. The folder tabs scroll away with the page.
for (const [width, height] of [[390, 67], [1440, 70]] as const) {
  test(`header at ${width}px: ${height}px and sticky`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/bills/89R/HB2");
    const measure = () =>
      page.evaluate(() => {
        const h = document.querySelector("header.masthead")!.getBoundingClientRect();
        return { top: Math.round(h.top), height: Math.round(h.height) };
      });
    expect(await measure()).toEqual({ top: 0, height });
    await page.mouse.wheel(0, 1500);
    await expect.poll(measure).toEqual({ top: 0, height });
    await expect(page.getByRole("switch", { name: /Help Mode/ })).toBeInViewport();
  });
}
