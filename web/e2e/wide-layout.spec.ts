import { expect, test } from "@playwright/test";

// Permanent rule (docs/design-system.md "Wide editorial layout"): desktop and
// wider screens use the whole editorial grid. Outer margins grow with the
// screen (64px at 1440 → 120px from 2560; content capped at 3200px), the header,
// page content and footer share one left edge, no page leaves its right-hand
// columns empty by accident, and nothing overflows. Phones are unchanged.
const PAGES = ["/", "/bills", "/bills/89R/HB2", "/bills/90R/HB1353", "/legislature", "/transparency", "/about"];
const FRAMES: [number, number][] = [
  // [viewport width, expected left edge of content]
  [1280, 64],
  [1440, 64],
  [1920, 88],
  [2560, 120],
  [3440, 120 + (3440 - 3200) / 2],
];

for (const [width, left] of FRAMES) {
  test(`wide frame at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    for (const path of PAGES) {
      await page.goto(path, { waitUntil: "networkidle" });
      const m = await page.evaluate(() => {
        const main = document.querySelector("main")!;
        const cs = getComputedStyle(main);
        const r = main.getBoundingClientRect();
        const contentLeft = r.left + parseFloat(cs.paddingLeft);
        const contentRight = r.right - parseFloat(cs.paddingRight);
        const wordmark = document.querySelector("header.masthead a")!.getBoundingClientRect().left;
        const footer = document.querySelector("footer > div")!;
        const footerLeft = footer.getBoundingClientRect().left + parseFloat(getComputedStyle(footer).paddingLeft);
        // The furthest right anything visible is painted: text, a fill, a rule or a graphic
        // (layout wrappers don't count, so an empty column can't hide behind one).
        let reach = 0;
        for (const el of main.querySelectorAll("*")) {
          const b = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          if (b.width === 0 || b.height === 0 || cs.visibility === "hidden") continue;
          const painted =
            [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) ||
            cs.backgroundColor !== "rgba(0, 0, 0, 0)" ||
            ["Top", "Right", "Bottom", "Left"].some((d) => parseFloat(cs.getPropertyValue(`border-${d.toLowerCase()}-width`)) > 0 && cs.getPropertyValue(`border-${d.toLowerCase()}-style`) !== "none") ||
            ["svg", "img", "input", "select", "table"].includes(el.tagName.toLowerCase());
          if (painted) reach = Math.max(reach, b.right);
        }
        return { contentLeft, contentRight, wordmark, footerLeft, reach, overflow: document.documentElement.scrollWidth - innerWidth };
      });
      expect(Math.round(m.contentLeft), `${path} left margin`).toBe(left);
      expect(Math.round(m.wordmark), `${path} header aligns`).toBe(left);
      expect(Math.round(m.footerLeft), `${path} footer aligns`).toBe(left);
      expect(m.overflow, `${path} overflow`).toBeLessThanOrEqual(0);
      expect(m.contentRight - m.reach, `${path} leaves its right-hand columns empty`).toBeLessThanOrEqual(2);
    }
  });
}

test("ultrawide compositions: lead story beside its briefs, parallel chambers, asymmetric questions", async ({ page }) => {
  // Home: the shared edition sits beside the reader's interests, so its lead and briefs pair up once that column is
  // wide enough (2560).
  await page.setViewportSize({ width: 2560, height: 1000 });
  await page.goto("/");
  await expect(page.locator("#texas article").first()).toBeVisible();
  const lead = (await page.locator("#texas > article").first().boundingBox())!;
  const briefs = (await page.locator("#texas > ul").first().boundingBox())!;
  expect(Math.abs(lead.y - briefs.y)).toBeLessThanOrEqual(1);
  expect(briefs.x).toBeGreaterThan(lead.x + lead.width);
  await page.setViewportSize({ width: 1920, height: 1000 });

  await page.goto("/legislature");
  await expect(page.locator("#senate")).toBeVisible();
  const house = (await page.locator("#house").boundingBox())!;
  const senate = (await page.locator("#senate").boundingBox())!;
  expect(Math.abs(house.y - senate.y)).toBeLessThanOrEqual(1);

  await page.goto("/bills/89R/HB2");
  // The record streams in after the loading state; measure once it has.
  await expect(page.locator("#meaning-heading")).toBeVisible();
  for (const id of ["meaning", "status", "impact", "involved"]) {
    const heading = (await page.locator(`#${id}-heading`).boundingBox())!;
    const body = (await page.locator(`#${id} .doc-section__body`).boundingBox())!;
    expect(Math.round(heading.x), id).toBe(88);
    expect(body.x, `${id} answer sits beside its heading`).toBeGreaterThan(heading.x + 300);
  }
});

test("phones keep the A02 mobile frame", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/bills/89R/HB2");
  await expect(page.locator("#meaning-heading")).toBeVisible();
  const heading = (await page.locator("#meaning-heading").boundingBox())!;
  const body = (await page.locator("#meaning .doc-section__body").boundingBox())!;
  expect(Math.round(heading.x)).toBe(20);
  expect(Math.round(body.x)).toBe(20);
  expect(body.y).toBeGreaterThan(heading.y);
});
