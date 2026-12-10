import { type Page, expect, test } from "@playwright/test";
import { graphicProblems } from "./helpers";

// Regression tests for figure geometry: clipped seats or rings, baselines
// through seats, figures colliding with their controls and legends, and
// horizontal overflow. See graphicProblems() in helpers.ts.
test.use({ contextOptions: { reducedMotion: "reduce" } });

const ALL_WIDTHS = [320, 360, 390, 430, 500, 640, 700, 768, 900, 1024, 1280, 1440, 1920, 2560];
const SOME_WIDTHS = [320, 768, 1440];

async function openEverything(page: Page) {
  await page.evaluate(async () => {
    document.querySelectorAll("details").forEach((d) => (d.open = true));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await Promise.all(document.getAnimations().map((a) => a.finished));
  });
}

/** Select the first and last seat of every visible diagram and focus one by keyboard, so rings are drawn. */
async function exerciseSeats(page: Page) {
  const svgs = page.locator("main svg:visible:has([data-seat])");
  for (let i = 0; i < (await svgs.count()); i++) {
    const seats = svgs.nth(i).locator("[data-seat]");
    await seats.last().click();
    expect(await graphicProblems(page)).toEqual([]);
    await seats.last().click();
    await seats.first().click();
    expect(await graphicProblems(page)).toEqual([]);
    await page.keyboard.press("ArrowRight"); // keyboard focus: the focus ring is drawn
    await expect(svgs.nth(i).locator('[data-ring="focus"]')).toHaveCount(1);
    expect(await graphicProblems(page)).toEqual([]);
    await page.keyboard.press("Escape");
  }
}

/** Below 1024px the Legislature shows one chamber at a time (components/chamber-switch.tsx): show this one. */
async function showChamber(page: Page, id: "house" | "senate") {
  const tab = page.getByRole("tab", { name: id === "house" ? "House" : "Senate" });
  if (await tab.isVisible()) await tab.click();
}

for (const width of ALL_WIDTHS) {
  test(`/legislature at ${width}px: seat diagrams fit, both modes, selected and focused`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/legislature", { waitUntil: "networkidle" });
    await openEverything(page);
    expect(await graphicProblems(page)).toEqual([]);
    for (const mode of ["District", "Party"]) {
      for (const id of ["house", "senate"] as const) {
        await showChamber(page, id);
        await page.locator(`#${id}`).getByRole("button", { name: mode, exact: true }).click();
        expect(await graphicProblems(page)).toEqual([]);
        await exerciseSeats(page);
      }
    }
  });

  test(`/bills/89R/HB2 at ${width}px: vote figures fit`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/bills/89R/HB2", { waitUntil: "networkidle" });
    await openEverything(page);
    expect(await graphicProblems(page)).toEqual([]);
    const vote = page.locator('[id^="vote-house"]').first();
    await vote.locator("summary", { hasText: "Seat diagram" }).click();
    await exerciseSeats(page);
  });
}

for (const width of SOME_WIDTHS) {
  for (const path of ["/", "/bills", "/bills/89R/SB1", "/bills/90R/HB1344", "/transparency"]) {
    test(`${path} at ${width}px: figures and frames fit`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path, { waitUntil: "networkidle" });
      await openEverything(page);
      expect(await graphicProblems(page)).toEqual([]);
    });
  }
}

test("House and Senate seats are drawn at the same size", async ({ page }) => {
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/legislature", { waitUntil: "networkidle" });
    const size = async (id: "house" | "senate") => {
      await showChamber(page, id);
      return page.locator(`#${id} svg:visible .seat-mark circle`).first().boundingBox();
    };
    const h = await size("house");
    const s = await size("senate");
    expect(Math.abs(h!.width - s!.width)).toBeLessThan(0.5);
    expect(h!.width).toBeGreaterThanOrEqual(18); // readable, never shrunk to fit
  }
});

test("200% text and 200% zoom: diagrams still fit", async ({ page }) => {
  // Browser zoom at 200% on a 1280px window lays out like a 640px viewport.
  for (const [width, text] of [[640, "100%"], [390, "200%"], [1440, "200%"]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/legislature", { waitUntil: "networkidle" });
    await page.evaluate((t) => (document.documentElement.style.fontSize = t), text);
    await openEverything(page);
    expect(await graphicProblems(page)).toEqual([]);
    await exerciseSeats(page);
  }
});
