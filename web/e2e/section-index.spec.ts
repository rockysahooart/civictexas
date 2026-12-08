import { expect, test } from "@playwright/test";

// The bill section index: sticky under the header at every width, in either
// scroll direction; a click lands the section heading below both bars; the tab of
// the section being read is marked (aria-current, a 2px ink underline, no fill); on phones the active
// tab is scrolled into view inside the row.
const TABS = [
  ["What it would do", "meaning"],
  ["Who it’s relevant to", "impact"],
  ["Where it stands", "status"],
  ["What you can do", "involved"],
  ["Official record", "record"],
] as const;

const INK = "rgb(81, 90, 103)"; // --ink, body copy (#515a67)

for (const width of [320, 390, 768, 1024, 1440, 1920, 2560]) {
  test(`section index at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/bills/89R/HB2", { waitUntil: "networkidle" });
    const nav = page.getByRole("navigation", { name: "Sections of this record" });
    const pinned = async () => {
      const header = await page.locator("header.masthead").boundingBox();
      const bar = await nav.boundingBox();
      return Math.abs(bar!.y - (header!.y + header!.height)) <= 1;
    };
    for (const [label, id] of TABS) {
      const tab = nav.getByRole("link", { name: label });
      await tab.click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expect(tab).toHaveAttribute("aria-current", "location");
      const style = await tab.evaluate((el) => {
        const cs = getComputedStyle(el);
        return { bg: cs.backgroundColor, color: cs.borderBottomColor, width: cs.borderBottomWidth };
      });
      expect(style).toEqual({ bg: "rgba(0, 0, 0, 0)", color: INK, width: "2px" });
      await expect(nav).toBeInViewport();
      const heading = (await page.locator(`#${id}-heading`).boundingBox())!;
      const bar = (await nav.boundingBox())!;
      // The heading is never under the sticky bars (Part E may sit lower at the page end).
      expect(heading.y, `${label} heading clear of the bar`).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
      if (id !== "record") expect(await pinned(), `${label}: bar under the header`).toBe(true);
      // Phones: the active tab is fully visible inside the scrolling row.
      const list = (await nav.locator("ul").boundingBox())!;
      await expect
        .poll(async () => {
          const t = (await tab.boundingBox())!;
          return t.x >= list.x - 1 && t.x + t.width <= list.x + list.width + 1;
        })
        .toBe(true);
    }
    // Scrolling back up keeps the bar pinned and follows the section in view.
    await page.locator("#status").scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, -200);
    await expect.poll(pinned).toBe(true);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(nav.locator('[aria-current="location"]')).toHaveCount(0);
  });
}

test("section index works from the keyboard", async ({ page }) => {
  await page.goto("/bills/90R/HB1353", { waitUntil: "networkidle" });
  const tab = page.getByRole("navigation", { name: "Sections of this record" }).getByRole("link", { name: "What you can do" });
  await tab.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#involved$/);
  await expect(tab).toHaveAttribute("aria-current", "location");
  // The browser moves the focus starting point to the section: Tab continues there.
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest("#involved")))).toBe(true);
});
