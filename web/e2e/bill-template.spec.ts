import { expect, test } from "@playwright/test";

// Every bill page uses one composition, whatever its status, summary or length;
// Help Mode slips sit in the margin on desktop and never move the reading text.
const BILLS = ["/bills/90R/HB1353", "/bills/89R/HB2", "/bills/90R/HJR83"];
const ORDER = ["meaning", "status", "impact", "involved", "record"];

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
    await expect(page.getByText("Help Mode on", { exact: true })).toBeVisible();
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
