import { expect, test, type Page, type Request } from "@playwright/test";
import { axeViolations, horizontalOverflow, watchConsole } from "./helpers";

// My life and My profession. Briefings list only bills that meet the shared eligibility rule; choices stay in the
// browser (never in the address or any request); everything else is counted on Awaiting impact analysis.

const PLACEHOLDERS = /not yet determined|not yet checked|official subject only|filed it under/i;

async function fresh(page: Page) {
  await page.goto("/my-life");
  await page.evaluate(() => localStorage.clear());
}

async function itemsIn(page: Page) {
  return page.locator('section[aria-labelledby="briefing-heading"] ol > li');
}

test("first visit: chooser open, nothing chosen, briefing explained", async ({ page }) => {
  await fresh(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Choose your circumstances" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your briefing appears here" })).toBeVisible();
  // Topics the impact analysis doesn't cover say so instead of offering an empty promise.
  await expect(page.getByText("Not yet covered by impact analysis").first()).toBeVisible();
});

test("a briefing shows only complete, cited analysis, and choices never leave the browser", async ({ page }) => {
  const problems = watchConsole(page);
  const requests: Request[] = [];
  page.on("request", (r) => requests.push(r));
  await fresh(page);
  await page.reload({ waitUntil: "networkidle" });
  const startUrl = page.url();

  await page.getByRole("checkbox", { name: "Housing and property ownership" }).check();
  await page.getByRole("checkbox", { name: "Family and caregiving" }).check();
  await expect(page.getByRole("heading", { name: "Your briefing", exact: true })).toBeVisible();
  await expect(page.getByText(/\d+ bills? could matter to your circumstances/)).toBeVisible();

  const items = await itemsIn(page);
  await expect(items.first()).toBeVisible();
  const n = await items.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < Math.min(n, 10); i++) {
    const item = items.nth(i);
    await expect(item.locator("dt", { hasText: "Why it matters" }).first()).toBeVisible();
    await expect(item.locator("dt", { hasText: "Who could be affected" })).toBeVisible();
    await expect(item.getByText(/^(Direct|Conditional|Indirect)$/).first()).toBeVisible();
    await expect(item.getByText(/^Cites /).first()).toBeVisible();
    await expect(item.getByRole("link", { name: /Official source/ })).toBeVisible();
    expect(await item.innerText()).not.toMatch(PLACEHOLDERS);
  }
  // Overlapping choices list each bill once.
  const ids = await items.locator("h4 a").allInnerTexts();
  expect(new Set(ids).size).toBe(ids.length);

  // Waiting bills are counted, with an unobtrusive link.
  await expect(page.getByRole("link", { name: /more related bills? awaits? impact analysis/ })).toBeVisible();

  // Privacy: the address never changed, and no request carries a choice.
  expect(page.url()).toBe(startUrl);
  for (const r of requests) {
    const url = r.url();
    expect(url).not.toMatch(/housing|family|circumstance/i);
    expect(r.postData() ?? "").not.toMatch(/housing|family/i);
  }
  expect(requests.filter((r) => r.url().includes("/api/impact-index")).every((r) => !new URL(r.url()).search)).toBe(true);
  expect(problems).toEqual([]);
});

test("returning visitor: saved choices on the overview, briefing first", async ({ page }) => {
  await fresh(page);
  await page.evaluate(() =>
    localStorage.setItem("texcivic.briefing.v1", JSON.stringify({ circumstances: ["housing"], professions: ["small_business"], remember: true })),
  );
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Welcome back. Your briefings" })).toBeVisible();
  await expect(page.getByText(/bills? with impact analysis · [\d,]+ related awaiting analysis/).first()).toBeVisible();
  await page.goto("/my-profession");
  // Chooser closed, briefing first.
  await expect(page.getByRole("heading", { name: "Your professions" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Small businesses", level: 3 })).toBeVisible();
  expect(await page.locator("main").innerText()).not.toMatch(PLACEHOLDERS);
});

test("a profession the analysis doesn't cover gets an honest empty state", async ({ page }) => {
  await fresh(page);
  await page.evaluate(() =>
    localStorage.setItem("texcivic.briefing.v1", JSON.stringify({ circumstances: [], professions: ["healthcare"], remember: true })),
  );
  await page.goto("/my-profession");
  await expect(page.getByText(/doesn’t\syet\sidentify\shealthcare\sas\sa\sgroup\sof\sits\sown/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Bills awaiting impact analysis" })).toBeVisible();
});

test("unticking Remember keeps choices only on the page", async ({ page }) => {
  await fresh(page);
  await page.reload();
  await page.getByRole("checkbox", { name: "Remember my choices on this device" }).uncheck();
  await page.getByRole("checkbox", { name: "Education" }).check();
  await expect(page.getByRole("heading", { name: "Your briefing", exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("texcivic.briefing.v1"))).toBeNull();
});

test("failed network: the briefing says so and can retry", async ({ page }) => {
  await fresh(page);
  await page.evaluate(() =>
    localStorage.setItem("texcivic.briefing.v1", JSON.stringify({ circumstances: ["housing"], professions: [], remember: true })),
  );
  let fail = true;
  await page.route("**/api/impact-index", (route) => (fail ? route.abort() : route.continue()));
  await page.goto("/my-life");
  await expect(page.getByRole("alert").filter({ hasText: "The briefing can’t be loaded right now" })).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Your briefing", exact: true })).toBeVisible();
});

test("keyboard: choose with Space, and the chooser is reachable in order", async ({ page }) => {
  await fresh(page);
  await page.reload();
  const box = page.getByRole("checkbox", { name: "Retirement" });
  await box.focus();
  await page.keyboard.press("Space");
  await expect(box).toBeChecked();
  await expect(page.getByRole("heading", { name: "Your briefing", exact: true })).toBeVisible();
});

test("awaiting impact analysis accounts for every bill", async ({ page }) => {
  await page.goto("/awaiting-impact-analysis");
  await expect(page.getByRole("heading", { name: "Awaiting impact analysis", level: 1 })).toBeVisible();
  const lead = await page.locator("main").innerText();
  const [, qualified, total] = lead.match(/([\d,]+) of the ([\d,]+) bills in the record/)!.map((x) => x?.replace(/,/g, ""));
  const cells = await page.locator("#coverage table tbody td").allInnerTexts();
  const sum = cells.reduce((a, c) => a + Number(c.replace(/,/g, "")), 0);
  expect(sum).toBe(Number(total));
  expect(Number(cells[0].replace(/,/g, ""))).toBe(Number(qualified));
});

for (const width of [390, 1440, 2560, 3440]) {
  test(`briefing layout at ${width}px: no overflow, no accessibility violations`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await fresh(page);
    await page.evaluate(() =>
      localStorage.setItem("texcivic.briefing.v1", JSON.stringify({ circumstances: ["housing", "healthcare"], professions: [], remember: true })),
    );
    await page.goto("/my-life");
    await expect(page.getByRole("heading", { name: "Your briefing", exact: true })).toBeVisible();
    expect(await horizontalOverflow(page)).toBe(0);
    expect(await axeViolations(page)).toEqual([]);
  });
}
