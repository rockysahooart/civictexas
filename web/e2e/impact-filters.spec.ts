import { expect, test, type Page, type Request } from "@playwright/test";

// "Who it affects" filters in the directory. Selections are transient and client-side: the address never changes,
// and no request carries a chosen group (the only request is the public, parameter-free index).
async function openPanel(page: Page) {
  await page.getByText("Find bills by who they could apply to").click();
  await expect(page.getByRole("group", { name: "Groups" })).toBeVisible();
}
async function choose(page: Page, category: string, group: string) {
  const cat = page.locator("details", { has: page.locator("summary", { hasText: category }) }).last();
  if (!(await cat.evaluate((d) => (d as HTMLDetailsElement).open))) await cat.locator("summary").click();
  await page.getByRole("checkbox", { name: group, exact: true }).check();
}

test("filters by group, explains matches and keeps choices off the network", async ({ page }) => {
  const requests: Request[] = [];
  page.on("request", (r) => requests.push(r));
  await page.goto("/bills", { waitUntil: "networkidle" });
  const startUrl = page.url();
  await openPanel(page);
  await choose(page, "Age and stage of life", "Older adults");

  const heading = page.locator("#impact-results-heading");
  await expect(heading).toContainText(/could apply/);
  const count = Number((await heading.innerText()).match(/([\d,]+) bills? could apply/)![1].replace(",", ""));
  expect(count).toBeGreaterThan(0);
  await expect(page.getByText(/checked against the bill text · .* related by official subject, not yet checked/)).toBeVisible();
  // Every result says why it matches.
  const first = page.locator("#impact-results-heading ~ ol > li").first();
  await expect(first.locator("dt")).toContainText("Older adults");
  await expect(first.locator("dd")).toContainText(/Applies|filed this bill under/);
  // The server-rendered register is replaced while groups are chosen.
  await expect(page.locator("#results-heading")).toHaveCount(0);

  // Any vs all.
  await choose(page, "Home and household", "Homeowners and property owners");
  const anyCount = Number((await heading.innerText()).match(/([\d,]+)/)![1].replace(",", ""));
  await page.getByRole("radio", { name: "Show only bills for all of them" }).check();
  await expect(heading).not.toHaveText(new RegExp(`^Register${anyCount} `));
  const allText = await heading.innerText();
  const allCount = /No bills/.test(allText) ? 0 : Number(allText.match(/([\d,]+)/)![1].replace(",", ""));
  expect(allCount).toBeLessThan(anyCount);

  // Remove one chip, then clear all.
  await page.getByRole("button", { name: /Homeowners and property owners/ }).click();
  await expect(page.getByRole("list", { name: "Chosen groups" }).getByRole("button")).toHaveCount(1);
  await page.getByRole("button", { name: "Clear all" }).click();
  await expect(page.locator("#results-heading")).toBeVisible();

  expect(page.url()).toBe(startUrl);
  const impact = requests.filter((r) => r.url().includes("/api/impact-index"));
  expect(impact).toHaveLength(1);
  expect(new URL(impact[0].url()).search).toBe("");
  for (const r of requests) {
    const body = r.postData() ?? "";
    expect(`${r.url()} ${body}`).not.toMatch(/older_adults|homeowners|Older%20adults/);
  }
});

test("an empty match says coverage is incomplete, not that nothing applies", async ({ page }) => {
  await page.goto("/bills?q=zzzz-no-such-words", { waitUntil: "networkidle" });
  await openPanel(page);
  await choose(page, "Where you live", "Gulf Coast");
  await expect(page.locator("#impact-results-heading")).toHaveText(/No bills found for these groups/);
  await expect(page.getByText(/most bills haven.t been checked yet/)).toBeVisible();
});

test("phones get the same panel without overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/bills", { waitUntil: "networkidle" });
  await openPanel(page);
  await choose(page, "School and education", "College and university students");
  await expect(page.locator("#impact-results-heading")).toContainText(/could apply|No bills/);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
