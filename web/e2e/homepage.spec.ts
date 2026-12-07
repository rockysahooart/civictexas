import { expect, test } from "@playwright/test";

// A02 overview: the intro and every module share the page's left edge; modules
// sit in columns 1-8, with Help Mode slips in the margin. "Status of records"
// sits beside the intro on desktop. Two ways in (My life, My profession) follow
// the intro; search has its own module further down.
const MODULES = ["#filed", "#enacted"];

async function edges(page: import("@playwright/test").Page, module: string) {
  return page.locator(module).evaluate((section) => {
    const r = (el: Element | null) => (el ? el.getBoundingClientRect() : null);
    const h = r(section.querySelector("h2"))!;
    const list = r(section.querySelector("ol"))!;
    return { heading: Math.round(h.left), list: Math.round(list.left), right: Math.round(list.right) };
  });
}

for (const width of [1280, 1920, 768]) {
  test(`homepage modules share the reading column at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const first = await edges(page, MODULES[0]);
    expect(first.list).toBe(first.heading);
    // From 1920 the two registers sit side by side; below that they share one edge.
    if (width < 1920) for (const m of MODULES.slice(1)) expect(await edges(page, m), m).toEqual(first);
    const intro = Math.round((await page.locator("#intro").boundingBox())!.x);
    const search = Math.round((await page.locator("#home-q").boundingBox())!.x);
    expect(intro).toBe(first.heading);
    // Search now has its own module ("Find a specific bill"); it lines up with that module's heading, which is in
    // the second column once modules sit side by side.
    const find = Math.round((await page.locator("#find h2").boundingBox())!.x);
    expect(search).toBe(find);
    if (width < 1920) expect(find).toBe(first.heading);
    // Desktop, Help Mode off: registers take the whole grid (no empty margin column).
    if (width >= 1024 && width < 1920) expect(first.right).toBeGreaterThan(width * 0.9);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBe(0);
  });
}

test("homepage rows are single link targets; status-of-records rows are not links", async ({ page }) => {
  await page.goto("/");
  for (const m of ["#filed", "#enacted"]) {
    const rows = page.locator(`${m} li`);
    if ((await rows.count()) === 0) continue;
    await expect(rows.first().getByRole("link")).toHaveCount(1);
  }
  const row = page.locator("#freshness tbody tr").first();
  await expect(row.getByRole("link")).toHaveCount(0);
  await expect(row).toContainText(/\d{4}|Not yet checked/);
});

test("intro: headline and lead, then two ways in; search one step down; nothing that grows with Help Mode", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const intro = page.locator('section[aria-labelledby="intro"]');
  await expect(intro.getByRole("heading", { level: 1 })).toBeVisible();
  const lead = (await intro.locator("p.type-lede").boundingBox())!;
  // Two primary entry points, after the statement.
  const doors = page.getByRole("region", { name: "Two ways in" });
  await expect(doors.getByRole("link", { name: "Open My life" })).toBeVisible();
  await expect(doors.getByRole("link", { name: "Open My profession" })).toBeVisible();
  expect((await doors.boundingBox())!.y).toBeGreaterThan(lead.y + lead.height);
  // Search and the register are secondary: below the doors, not in the intro.
  await expect(intro.getByRole("search")).toHaveCount(0);
  expect((await page.locator("#home-q").boundingBox())!.y).toBeGreaterThan((await doors.boundingBox())!.y);
  const off = (await intro.boundingBox())!.height;
  await page.context().addCookies([{ name: "ct_help", value: "on", url: baseURL! }]);
  await page.reload();
  await expect(intro.getByRole("complementary")).toHaveCount(0);
  expect((await intro.boundingBox())!.height).toBe(off);
});
