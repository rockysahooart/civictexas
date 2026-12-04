import { expect, test } from "@playwright/test";

// The homepage sections are one system: every module's heading, note lane and
// list rows sit on the same page columns, so their edges line up exactly.
const MODULES = ["#filed", "#actions", "#enacted", "#freshness"];

async function lanes(page: import("@playwright/test").Page, module: string) {
  return page.locator(module).evaluate((section) => {
    const row = section.querySelector("li")!;
    const cells = [...row.children].map((c) => Math.round(c.getBoundingClientRect().left));
    const heading = Math.round(section.querySelector("h2")!.getBoundingClientRect().left);
    return { heading, cells: cells.sort((a, b) => a - b) };
  });
}

for (const width of [1280, 1920, 768]) {
  test(`homepage modules share one set of lanes at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const first = await lanes(page, MODULES[0]);
    // Identifier, caption and status lanes: three distinct edges.
    expect(new Set(first.cells).size).toBe(3);
    for (const m of MODULES.slice(1)) {
      const other = await lanes(page, m);
      expect(other.heading, `${m} heading`).toBe(first.heading);
      expect(other.cells, `${m} lanes`).toEqual(first.cells);
    }
    // The search field starts on the caption lane on desktop.
    if (width >= 1024) {
      const search = Math.round((await page.locator("#home-q").boundingBox())!.x);
      expect(search).toBe(first.cells[1]);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBe(0);
  });
}

test("homepage rows are single link targets; coverage rows are not links", async ({ page }) => {
  await page.goto("/");
  for (const m of ["#filed", "#actions", "#enacted"]) {
    const rows = page.locator(`${m} li`);
    if ((await rows.count()) === 0) continue;
    await expect(rows.first().getByRole("link")).toHaveCount(1);
  }
  await expect(page.locator("#freshness li").first().getByRole("link")).toHaveCount(0);
  await expect(page.locator("#freshness li").first()).toContainText(/Last checked|Not yet checked/);
});
