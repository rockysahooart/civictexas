import { expect, test } from "@playwright/test";
import { PAGES, WIDTHS, expectNoProblems, horizontalOverflow, watchConsole } from "./helpers";

// Every route at every target width, with Help Mode off and on:
// no horizontal page overflow, no console or hydration errors.
for (const width of WIDTHS) {
  for (const help of ["off", "on"] as const) {
    test(`layout at ${width}px, Help Mode ${help}`, async ({ page, baseURL }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.context().addCookies([{ name: "ct_help", value: help, url: baseURL! }]);
      const problems = watchConsole(page);
      for (const path of PAGES) {
        await page.goto(path, { waitUntil: "networkidle" });
        expect(await page.locator("html").getAttribute("data-help"), path).toBe(help);
        expect(await horizontalOverflow(page), `${path} overflows at ${width}px`).toBeLessThanOrEqual(0);
        // Touch targets: the Help Mode toggle and primary navigation are at least 44px tall.
        for (const box of [await page.getByRole("switch", { name: "Help Mode" }).boundingBox(), await page.locator('nav[aria-label="Main"] a:visible, summary:has-text("Change folder"):visible').first().boundingBox()]) {
          expect(box!.height, `${path} touch target`).toBeGreaterThanOrEqual(44);
        }
      }
      await expectNoProblems(problems);
    });
  }
}
