import { expect, test } from "@playwright/test";

// WCAG 2.4.7 (focus visible) and 2.4.11 (focus not obscured): tab through the
// densest pages and check every focused control has a visible indicator and
// isn't hidden under the sticky masthead or section bar.
// Reduced motion makes scrolling instant, so positions are final when measured.
test.use({ contextOptions: { reducedMotion: "reduce" } });

const PAGES = ["/", "/bills?q=school", "/bills/89R/HB2", "/legislature", "/transparency"];

for (const width of [390, 1440]) {
  for (const path of PAGES) {
    test(`${path} at ${width}px: focus is always visible and unobscured`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path, { waitUntil: "networkidle" }); // focus handlers attach on hydration
      const problems: string[] = [];
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press("Tab");
        const r = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null;
          if (!el || el === document.body) return null;
          const cs = getComputedStyle(el);
          const b = el.getBoundingClientRect();
          const name = (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 40);
          if (b.width === 0 || b.height === 0) return { name, ok: true };
          // Seats in a diagram show focus as a ring drawn in the SVG, above every other seat.
          const ring = el instanceof SVGElement && !!el.ownerSVGElement?.querySelector('[data-ring="focus"]');
          // Whole-entry links draw the ring around the entry, on ::after.
          const after = el.classList.contains("entry-link") ? getComputedStyle(el, "::after") : null;
          const entryRing = !!after && after.outlineStyle !== "none" && parseFloat(after.outlineWidth) >= 2;
          const indicator =
            (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2) || cs.boxShadow !== "none" || ring || entryRing;
          // Probe a few points: the control is obscured only if all are covered.
          const pts = [
            [b.left + b.width / 2, b.top + b.height / 2],
            [b.left + 2, b.top + 2],
            [b.right - 2, b.bottom - 2],
          ];
          const visible = pts.some(([x, y]) => {
            if (y < 0 || y > innerHeight || x < 0 || x > innerWidth) return false;
            const hit = document.elementFromPoint(x, y);
            return !!hit && (hit === el || el.contains(hit) || hit.contains(el));
          });
          return { name, ok: indicator && visible, indicator, visible };
        });
        if (r && !r.ok) problems.push(JSON.stringify(r));
      }
      expect(problems).toEqual([]);
    });
  }
}

test("Escape closes an open term definition and keeps focus on the term", async ({ page, baseURL }) => {
  await page.context().addCookies([{ name: "ct_help", value: "on", url: baseURL! }]);
  await page.goto("/bills/89R/HB2", { waitUntil: "networkidle" });
  const term = page.locator(".help-only button[aria-expanded]").first();
  await term.focus();
  await page.keyboard.press("Enter");
  await expect(term).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(term).toHaveAttribute("aria-expanded", "false");
  await expect(term).toBeFocused();
});
