import { expect, test } from "@playwright/test";
import { PAGES, axeViolations } from "./helpers";

// WCAG 2.2 AA automated checks (axe) on every route, mobile and desktop, Help Mode off and on.
for (const width of [390, 1440]) {
  for (const help of ["off", "on"] as const) {
    test(`axe at ${width}px, Help Mode ${help}`, async ({ page, baseURL }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.context().addCookies([{ name: "ct_help", value: help, url: baseURL! }]);
      const failures: string[] = [];
      for (const path of PAGES) {
        await page.goto(path, { waitUntil: "networkidle" });
        // Open every disclosure so collapsed content is checked too. The phone menu (outside main) is a disclosure that
        // drops over the page, so it stays closed here (it would cover the targets under it) and is checked open below.
        await page.evaluate(() =>
          document.querySelectorAll("details").forEach((d) => (d.open = Boolean(d.closest("main")))),
        );
        // Help notes fade in when shown; measure colors once they have settled.
        // The current-stage pulse loops forever, so only finite animations are awaited.
        await page.evaluate(() =>
          Promise.all(
            document
              .getAnimations()
              .filter((a) => a.effect?.getTiming().iterations !== Infinity)
              .map((a) => a.finished),
          ),
        );
        for (const v of await axeViolations(page)) failures.push(`${path}: ${v}`);
        if (path === "/") {
          await page.evaluate(() =>
            document.querySelectorAll("details").forEach((d) => (d.open = !d.closest("main"))),
          );
          for (const v of await axeViolations(page)) failures.push(`${path} (menu open): ${v}`);
        }
      }
      expect(failures, failures.join("\n")).toEqual([]);
    });
  }
}

test("reduced motion removes help animation", async ({ page, baseURL }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.context().addCookies([{ name: "ct_help", value: "on", url: baseURL! }]);
  await page.goto("/bills/89R/HB2");
  const anim = await page.locator("aside.help-only").first().evaluate((el) => getComputedStyle(el).animationName);
  expect(anim).toBe("none");
});

test("reduced motion removes the current-stage pulse", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/bills?sort=filed");
  await page.locator("a.entry-link").first().click();
  const pulse = page.locator(".stage-pulse");
  if (await pulse.count()) {
    expect(await pulse.first().evaluate((el) => getComputedStyle(el, "::after").animationName)).toBe("none");
  }
});

test("text scales to 200% without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/bills/89R/HB2");
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
