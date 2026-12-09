import { expect, test, type Page } from "@playwright/test";
import { axeViolations } from "./helpers";

// The filing cabinet above the front page's headline (components/edition/filing-cabinet.tsx, lib/filing-cabinet.ts).
// It replaced the full-screen entry loader (the owner's choice, Dec 9, 2026): it is part of the introduction, plays
// its 5 s take once and stops at rest, and nothing covers any page.
const CABINET = ".front-intro [data-filing-cabinet]";
const PARTS = [".tca-cam", ".tca-d1", ".tca-d2", ".tca-d3", ".tca-d4", ".tca-fa", ".tca-fb", ".tca-marker"];

/** Each drawer's depth and the rail marker's height, from their computed transforms. */
const restPose = (page: Page) =>
  page.locator(CABINET).evaluate((el) => {
    const m = (sel: string) => new DOMMatrix(getComputedStyle(el.querySelector(sel)!).transform);
    return { drawers: [".tca-d1", ".tca-d2", ".tca-d3", ".tca-d4"].map((d) => m(d).m43), marker: m(".tca-marker").m42 };
  });
const REST = { drawers: [-12, -12, -12, -12], marker: -6.5 };

/** Every animation in the cabinet run to its last frame. */
const toRest = (page: Page) =>
  page.locator(CABINET).evaluate((el) => el.getAnimations({ subtree: true }).forEach((a) => a.finish()));

test("no page is covered by a loader; the cabinet is drawn only in the front page's introduction", async ({ page }) => {
  for (const path of ["/", "/bills", "/bills/89R/HB2", "/calendar", "/about"]) {
    const html = await (await page.request.get(path)).text();
    expect(html, path).not.toContain("data-entry-loader");
    expect(html, path).not.toContain("tca-entry");
    if (path === "/") expect(html).toContain("data-filing-cabinet");
    else expect(html, path).not.toContain("data-filing-cabinet");
  }
  await page.goto("/");
  // Nothing stands over the page: the headline is the element under the middle of its own box, from the first paint.
  const h1 = (await page.locator("#front").boundingBox())!;
  expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest("#front"), [h1.x + 20, h1.y + h1.height / 2])).toBe(true);
  // It sets no cookie.
  expect(await page.context().cookies()).toEqual([]);
  // The cabinet alone: no track and no drawer readout under it.
  expect(await page.locator(".tca-ind, .tca-track, .tca-dots").count()).toBe(0);
});

test("the introduction reads date, cabinet, headline, caption, button", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto("/");
  const top = (sel: string) => page.locator(sel).first().evaluate((el) => el.getBoundingClientRect().top);
  const order = [".front-intro__date", CABINET, "#front", ".front-intro__caption", ".front-intro__cta"];
  const ys = [];
  for (const sel of order) ys.push(await top(sel));
  for (let i = 1; i < ys.length; i++) expect(ys[i], order[i]).toBeGreaterThan(ys[i - 1]);
  // In the source too, so reading and tab order match.
  const source = await page.locator(".front-intro__inner").evaluate((inner) =>
    [...inner.children].map((c) => c.className.split(" ").find((n) => n.startsWith("front-intro__")) ?? c.id),
  );
  expect(source).toEqual(["front-intro__date", "front-intro__figure", "front-intro__title", "front-intro__caption", "front-intro__cta"]);
});

test("decoration: hidden from assistive technology, no text, nothing that takes focus", async ({ page }) => {
  await page.goto("/");
  const cabinet = page.locator(CABINET);
  await expect(cabinet).toHaveAttribute("aria-hidden", "true");
  expect((await cabinet.textContent())?.trim()).toBe("");
  expect(await cabinet.locator("a, button, input, select, textarea, [tabindex]").count()).toBe(0);
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  await expect(page.getByRole("status").filter({ has: cabinet })).toHaveCount(0);
  expect(await axeViolations(page)).toEqual([]);
});

test("full motion: one 5 s take, once, and every part keeps its last frame, at rest", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const motion = await page.locator(CABINET).evaluate((el, parts) => {
    const anim = (sel: string) => {
      const cs = getComputedStyle(el.querySelector(sel)!);
      return `${cs.animationName} ${cs.animationDuration} ${cs.animationIterationCount} ${cs.animationFillMode}`;
    };
    return Object.fromEntries(parts.map((p) => [p, anim(p)]));
  }, PARTS);
  expect(motion).toEqual({
    ".tca-cam": "tca-camera 5s 1 both",
    ".tca-d1": "tca-d1 5s 1 both",
    ".tca-d2": "tca-d2 5s 1 both",
    ".tca-d3": "tca-d3 5s 1 both",
    ".tca-d4": "tca-d4 5s 1 both",
    ".tca-fa": "tca-fa 5s 1 both",
    ".tca-fb": "tca-fb 5s 1 both",
    ".tca-marker": "tca-marker 5s 1 both",
  });
  // It ends on its own, about 5 s after it starts, and stays at rest: nothing in it runs after that.
  const ended = await page.locator(CABINET).evaluate(async (el) => {
    const started = performance.now();
    await Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished));
    return { took: performance.now() - started, running: el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length };
  });
  expect(ended.took).toBeLessThan(5_500);
  expect(ended.running).toBe(0);
  // The rest pose, the same one reduced motion draws: every drawer shut, the marker at B.
  expect(await restPose(page)).toEqual(REST);
});

test("reduced motion: the cabinet is drawn at rest and nothing moves", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const names = await page.locator(CABINET).evaluate((el) => [...el.querySelectorAll("*")].map((n) => getComputedStyle(n).animationName));
  expect(new Set(names)).toEqual(new Set(["none"]));
  expect(await page.locator(CABINET).evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
  expect(await restPose(page)).toEqual(REST);
});

test("the introduction's pause control holds the cabinet with the headline", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.getByRole("button", { name: "Pause the animation" }).click();
  const states = await page.locator(CABINET).evaluate((el) => [...new Set(el.getAnimations({ subtree: true }).map((a) => a.playState))]);
  expect(states.every((s) => s === "paused" || s === "finished")).toBe(true);
  await page.getByRole("button", { name: "Play the animation" }).click();
  const after = await page.locator(CABINET).evaluate((el) => el.getAnimations({ subtree: true }).map((a) => a.playState));
  expect(after).not.toContain("paused");
});

test("no layout shift: the cabinet takes its own room from the first paint", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { shifts: number };
    w.shifts = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) w.shifts += (e as unknown as { value: number }).value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/");
  const before = await page.locator("#front").boundingBox();
  await toRest(page);
  expect(await page.locator("#front").boundingBox()).toEqual(before);
  expect(await page.evaluate(() => (window as unknown as { shifts: number }).shifts)).toBe(0);
});

// The whole introduction is in the first screen, the action at least 48px above the fold, at every size from a
// 375 x 600 phone (390 x 664 is an iPhone with Safari's bars) to 3440 x 1440. Phones: the cabinet is the focal point,
// centred, as large as that allows and at most 80-90% of the column, whole and never widening the page. Tablets and
// wider: the cube's left edge on the column's.
for (const [width, height] of [
  [375, 600],
  [360, 780],
  [390, 664],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
  [3440, 1440],
] as const) {
  test(`at ${width}×${height} the introduction fits the first screen with a gap under the action`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const phone = width < 768;
    // The cabinet's figure (its stage may be wider; only the empty sides are clipped, checked below).
    for (const sel of [".front-intro__date", ".front-intro__figure", "#front", ".front-intro__caption", ".front-intro__cta"])
      await expect(page.locator(sel).first(), sel).toBeInViewport({ ratio: 1 });
    // The action ends at least 48px above the fold: a conservative gap, clear of a browser's floating toolbar.
    const cta = (await page.locator(".front-intro__cta").boundingBox())!;
    expect(height - (cta.y + cta.height)).toBeGreaterThanOrEqual(47.5);
    // Through the whole take (sampled each half second), the drawing stays whole, below the date, and the page never
    // widens.
    for (let t = 0; t <= 5000; t += 500) {
      await page.locator(CABINET).evaluate((el, at) => el.getAnimations({ subtree: true }).forEach((a) => { a.pause(); a.currentTime = at; }), t);
      const m = await page.evaluate(() => {
        const faces = [...document.querySelectorAll(".front-intro .tca-cam i")].map((f) => f.getBoundingClientRect()).filter((r) => r.width);
        const inner = document.querySelector(".front-intro__inner")!.getBoundingClientRect();
        const date = document.querySelector(".front-intro__date")!.getBoundingClientRect();
        return {
          left: Math.min(...faces.map((r) => r.left)),
          right: Math.max(...faces.map((r) => r.right)),
          top: Math.min(...faces.map((r) => r.top)),
          inner: { left: inner.left, right: inner.right },
          dateBottom: date.bottom,
          overflow: document.documentElement.scrollWidth - innerWidth,
        };
      });
      expect(m.overflow, `${t} ms`).toBeLessThanOrEqual(0);
      // On phones inside the column; from tablets the camera's move may reach a few pixels into the page's margin.
      expect(m.left, `${t} ms`).toBeGreaterThanOrEqual(phone ? m.inner.left - 1 : 0);
      expect(m.right, `${t} ms`).toBeLessThanOrEqual(m.inner.right + 1);
      expect(m.top, `${t} ms`).toBeGreaterThan(m.dateBottom);
    }
    await toRest(page);
    const rest = await page.evaluate(() => {
      const faces = [...document.querySelectorAll(".front-intro .tca-cam i")].map((f) => f.getBoundingClientRect()).filter((r) => r.width);
      const inner = document.querySelector(".front-intro__inner")!.getBoundingClientRect();
      const caption = document.querySelector(".front-intro__caption")!.getBoundingClientRect();
      const left = Math.min(...faces.map((r) => r.left));
      const right = Math.max(...faces.map((r) => r.right));
      return { left, right, width: right - left, column: caption.left, innerWidth: inner.width, innerCenter: (inner.left + inner.right) / 2 };
    });
    if (phone) {
      expect(Math.abs((rest.left + rest.right) / 2 - rest.innerCenter)).toBeLessThan(2);
      expect(rest.width / rest.innerWidth).toBeLessThan(0.95);
    } else {
      expect(Math.abs(rest.left - rest.column)).toBeLessThan(2);
    }
  });
}
