import { expect, test } from "@playwright/test";

test.describe("Bill index", () => {
  test("the directory lists 10 records per page, newest filing first, each with its filing date", async ({ page }) => {
    await page.goto("/bills");
    const rows = page.locator("ol > li");
    await expect(rows).toHaveCount(10);
    await expect(page.getByText(/Showing 1–10 of [\d,]+ · newest filings first/)).toBeVisible();
    const dates = await rows.evaluateAll((items) =>
      items.map((li) => /Filed (\w{3}\.? \d{1,2}, \d{4})/.exec(li.textContent ?? "")?.[1] ?? ""),
    );
    expect(dates.every(Boolean)).toBe(true);
    const times = dates.map((d) => Date.parse(d.replace(".", "")));
    expect([...times].sort((a, b) => b - a)).toEqual(times);
    await expect(page.locator("#sort")).toHaveValue("filed");
  });

  test("bill number search finds the bill", async ({ page }) => {
    await page.goto("/bills?q=HB+2&session=89R");
    await expect(page.getByRole("heading", { level: 3 }).first()).toContainText("HB 2");
  });

  test("filters come from the URL, show as removable chips, and survive pagination", async ({ page }) => {
    await page.goto("/bills?session=90R&chamber=house&sort=number");
    await expect(page.locator("#session")).toHaveValue("90R");
    await expect(page.locator("#chamber")).toHaveValue("house");
    const chips = page.getByRole("list", { name: "Active filters" });
    await expect(chips.getByRole("link")).toHaveCount(2);
    const next = page.getByRole("link", { name: /Next/ });
    await expect(next).toHaveAttribute("href", /session=90R/);
    await expect(next).toHaveAttribute("href", /chamber=house/);
    await expect(next).toHaveAttribute("href", /sort=number/);
    await chips.getByRole("link", { name: /Filed in the House/ }).click();
    await expect(page).toHaveURL(/session=90R/);
    await expect(page).not.toHaveURL(/chamber=/);
  });

  test("invalid parameters are reported, not silently dropped", async ({ page }) => {
    await page.goto("/bills?session=banana&status=nope");
    await expect(page.getByText("Part of this search address couldn't be used")).toBeVisible();
    await expect(page.getByText(/session, status/)).toBeVisible();
  });

  test("empty results offer working recovery", async ({ page }) => {
    await page.goto("/bills?q=zzzqqqxx&session=90R");
    await expect(page.getByText("No bills match this search")).toBeVisible();
    await page.getByRole("link", { name: "Search again without filters" }).click();
    await expect(page).toHaveURL(/q=zzzqqqxx/);
    await expect(page).not.toHaveURL(/session=/);
  });

  test("a page past the end says so and links to page 1", async ({ page }) => {
    await page.goto("/bills?page=999");
    await expect(page.getByText("There is no page 999 for this search")).toBeVisible();
    await expect(page.getByRole("link", { name: "Go to the first page" })).toHaveAttribute("href", "/bills");
  });

  test("a record links back to the visitor's search", async ({ page }) => {
    await page.goto("/bills?session=89R&sort=number");
    await page.getByRole("heading", { level: 3 }).first().getByRole("link").click();
    await expect(page.getByRole("link", { name: /Back to your results/ })).toHaveAttribute("href", "/bills?session=89R&sort=number");
  });

  test("filters fold away on mobile and open when active", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/bills");
    await expect(page.locator("details").filter({ hasText: "Filters and sorting" })).not.toHaveAttribute("open", "");
    await page.goto("/bills?status=signed");
    await expect(page.locator("details").filter({ hasText: "Filters and sorting" })).toHaveAttribute("open", "");
  });
});
