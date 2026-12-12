import { expect, test, type Page } from "@playwright/test";

// Phones: fewer, plainer details (the owner's choice, Dec 11, 2026; docs/design-system.md "Phones"). Under 768px the
// short secondary lines beside larger type are left out, there are no chips, All bills carries the session in the
// record line, labels share one style and lists start every line on the same edge. Tablets and wider are unchanged.
const KEY = "texcivic.edition.v2";
const shown = (page: Page, sel: string) =>
  page.locator(sel).evaluateAll((els) => els.filter((e) => getComputedStyle(e).display !== "none" && e.getBoundingClientRect().height > 0).length);

for (const [width, phone] of [[390, true], [1440, false]] as const) {
  test(`${width}px: secondary lines beside headings ${phone ? "are left out" : "stay"}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/bills", "/bills/90R/HB1381", "/legislature"]) {
      await page.goto(path, { waitUntil: "networkidle" });
      await expect(page.locator("main h1").first()).toBeVisible();
      const n = await page.locator(".caption-aside").count();
      if (n === 0) continue;
      if (phone) expect(await shown(page, ".caption-aside"), path).toBe(0);
      else expect(await shown(page, ".caption-aside"), path).toBeGreaterThan(0);
    }
  });

  test(`${width}px: All bills puts the session ${phone ? "in the record line" : "beside the number"}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/bills?q=landlord");
    const entry = page.locator("ol[data-register] > li").first();
    await expect(entry).toBeVisible();
    expect(await shown(page, "ol[data-register] > li:first-child .bill-entry__tag")).toBe(phone ? 0 : 1);
    expect(await shown(page, "ol[data-register] > li:first-child .bill-entry__session")).toBe(phone ? 2 : 0);
    if (phone) {
      await expect(entry.locator(".bill-entry__meta")).toContainText(/Filed [A-Z][a-z]{2} \d{1,2}, \d{4}\s*·\s*\d{2,3}R/);
      const ink = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--ink-heading").trim());
      const rgb = await page.evaluate((c) => { const e = document.createElement("i"); e.style.color = c; document.body.append(e); const v = getComputedStyle(e).color; e.remove(); return v; }, ink);
      expect(await entry.locator(".bill-entry__title").evaluate((e) => getComputedStyle(e).color)).toBe(rgb);
    }
  });
}

test("phones: a category's count is plain cobalt text, no chip", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: true })), KEY);
  await page.goto("/#your-edition");
  const count = page.locator(".discover__count").first();
  await expect(count).toHaveText("1 chosen");
  const s = await count.evaluate((e) => {
    const cs = getComputedStyle(e);
    return { bg: cs.backgroundColor, pad: cs.paddingLeft, dot: getComputedStyle(e, "::before").content };
  });
  expect(s).toEqual({ bg: "rgba(0, 0, 0, 0)", pad: "0px", dot: "none" });
});

test("phones: lists of groups start every line on the same edge", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const li = page.locator(".story__who li").first();
  await expect(li).toBeVisible();
  expect(await li.evaluate((e) => [getComputedStyle(e).paddingLeft, getComputedStyle(e).textIndent])).toEqual(["0px", "0px"]);
});
