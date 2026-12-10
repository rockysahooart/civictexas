import { expect, test } from "@playwright/test";
import { axeViolations, expectNoProblems, horizontalOverflow, watchConsole } from "./helpers";

// The 90th Legislature before it takes office (lib/legislature-preview.ts): a switch beside the 89th, a quiet
// "Preview" label, every seat with a status, and no name or party where the result isn't known.

test.describe("90th Legislature preview", () => {
  test("the 89th stays the default until members take office, with the preview one step away", async ({ page }) => {
    await page.goto("/legislature");
    const nav = page.getByRole("navigation", { name: "Legislatures" });
    await expect(nav.getByRole("link", { name: "89th Legislature" })).toHaveAttribute("aria-current", "page");
    const preview = nav.getByRole("link", { name: /90th Legislature\s*Preview/ });
    await expect(preview).toBeVisible();
    await expect(page.locator("[data-preview-note]")).toHaveCount(0);
    await preview.click();
    await expect(page).toHaveURL(/legislature=90/);
    await expect(nav.getByRole("link", { name: /90th Legislature/ })).toHaveAttribute("aria-current", "page");
    await expect(page.locator("[data-preview-note]")).toContainText("90th Legislature · Preview");
    await page.goBack();
    await expect(nav.getByRole("link", { name: "89th Legislature" })).toHaveAttribute("aria-current", "page");
  });

  test("every seat has a status; unknown results carry no name or party", async ({ page }) => {
    await page.goto("/legislature?legislature=90", { waitUntil: "networkidle" });
    for (const [id, seats] of [["house", 150], ["senate", 31]] as const) {
      const section = page.locator(`#${id}`);
      await expect(section.getByRole("button", { name: "Status", exact: true })).toHaveAttribute("aria-pressed", "true");
      const rows = section.locator("tbody tr");
      await expect(rows).toHaveCount(seats);
      for (const row of await section.locator('tbody tr[data-status="unconfirmed"], tbody tr[data-status="opening"]').all()) {
        await expect(row.locator("th")).toHaveText("Not yet known");
        await expect(row.locator("td").nth(1)).toHaveText("—");
      }
    }
    const hd61 = page.locator('#house tbody tr[data-status="unconfirmed"]').filter({ has: page.locator("td.meta", { hasText: /^61$/ }) });
    await expect(hd61).toContainText("recount");
  });

  test("a seat's details say where it stands and who holds it now", async ({ page }) => {
    await page.goto("/legislature?legislature=90", { waitUntil: "networkidle" });
    const house = page.locator("#house");
    const seat = house.locator('svg:visible [data-seat][aria-label^="District 61,"]');
    await seat.click();
    const readout = house.locator("[data-viz-block=readout]");
    await expect(readout).toContainText("District 61: not yet known");
    await expect(readout).toContainText("Result not confirmed");
    await expect(readout).toContainText("Held now by");
    // No party is given for a seat whose result isn't known.
    await expect(readout.locator("dt", { hasText: /^Party$/ })).toHaveCount(0);
  });

  for (const width of [390, 768, 1440]) {
    test(`fits and passes axe at ${width}px`, async ({ page }) => {
      const problems = watchConsole(page);
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/legislature?legislature=90", { waitUntil: "networkidle" });
      expect(await horizontalOverflow(page)).toBe(0);
      await expectNoProblems([...problems, ...(await axeViolations(page))]);
    });
  }
});
