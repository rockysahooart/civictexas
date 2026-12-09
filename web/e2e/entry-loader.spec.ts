import { expect, test, type Page } from "@playwright/test";
import { axeViolations } from "./helpers";

// The first-arrival loader (components/entry/entry-loader.tsx, lib/entry-loader.ts). playwright.config.ts gives every
// other test the "already arrived" cookie; these start as a new visitor, with no cookies at all.
test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1440, height: 900 } });

const LOADER = "[data-entry-loader]";
const TAKE_MS = 5000;

/** Holds requests matching `pattern` until the returned function is called. */
async function hold(page: Page, pattern: string) {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route(pattern, async (route) => {
    await gate;
    await route.continue().catch(() => {});
  });
  return release;
}
// Holding the scripts keeps the page from hydrating: the loader is in the server's HTML and nothing has ended it.
const holdScripts = (page: Page) => hold(page, "**/_next/static/**/*.js");
// Holding the fonts lets the page hydrate but keeps it from being ready (fonts.ready and the load event wait).
const holdFonts = (page: Page) => hold(page, "**/*.woff2");

const entered = async (page: Page) => (await page.context().cookies()).find((c) => c.name === "ct_entered");

test("first arrival: the loader covers the window from the first paint and plays one 5 s take", async ({ page }) => {
  const release = await holdScripts(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const loader = page.locator(LOADER);
  await expect(loader).toBeVisible();
  await expect(loader).toHaveAttribute("data-entry-loader", "showing");
  expect(await loader.boundingBox()).toEqual({ x: 0, y: 0, width: 1440, height: 900 });
  // No text at all: no status lines, no caption.
  expect((await loader.textContent())?.trim()).toBe("");
  // The page is rendered underneath, complete, the whole time.
  await expect(page.locator("main h1")).toBeAttached();
  await expect(page.locator("main h1")).toContainText(/\S/);

  // Ready long before 5 s, the take still plays to its end.
  release();
  await page.waitForFunction(() => document.readyState === "complete" && document.cookie.includes("ct_entered=1"));
  await page.waitForFunction(() => {
    const take = document.querySelector<HTMLElement>("[data-entry-loader]")?.getAnimations().find((a) => (a as CSSAnimation).animationName === "tca-entry-out");
    return take && Number(take.currentTime) > 3000;
  });
  await expect(loader).toHaveAttribute("data-entry-loader", "showing");
  await expect(loader).toBeVisible();
  // Then it goes, 5 s and a 200 ms fade after it started.
  await expect(loader).toHaveCount(0, { timeout: 4_000 });
  await expect(page.locator("main h1")).toBeVisible();
  // Remembered for the browser session only: a session cookie, with no expiry.
  const cookie = await entered(page);
  expect(cookie?.value).toBe("1");
  expect(cookie?.expires).toBe(-1);
});

test("it lasts the whole 5 s take from the first paint, even when the page is ready sooner", async ({ page }) => {
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      const cover = document.querySelector<HTMLElement>("[data-entry-loader]");
      if (!cover) return;
      const take = cover.getAnimations().find((a) => (a as CSSAnimation).animationName === "tca-entry-out");
      if (!take) return;
      (window as unknown as { take: Animation }).take = take;
      observer.disconnect();
      new MutationObserver((__, gone) => {
        if (document.querySelector("[data-entry-loader]")) return;
        (window as unknown as { ended: number }).ended = performance.now();
        gone.disconnect();
      }).observe(document.body, { childList: true });
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/");
  await expect(page.locator(LOADER)).toHaveCount(0, { timeout: TAKE_MS + 3_000 });
  // From the moment the take started playing (its animation's start time, on the page's clock) to its removal.
  const lasted = await page.evaluate(() => {
    const w = window as unknown as { take: Animation; ended: number };
    return w.ended - Number(w.take.startTime);
  });
  // Never shorter than the take and its fade, even though the page was ready long before; the upper bound allows for
  // a busy machine running four test workers (alone it ends within a frame or two of 5.2 s).
  expect(lasted).toBeGreaterThanOrEqual(TAKE_MS + 200);
  expect(lasted).toBeLessThan(TAKE_MS + 200 + 1_500);
});

test("first arrival on any page, not only the front page", async ({ page }) => {
  for (const path of ["/bills", "/bills/89R/HB2", "/calendar", "/about"]) {
    const html = await (await page.request.get(path, { headers: { cookie: "" } })).text();
    expect(html, path).toContain('data-entry-loader="showing"');
    const again = await (await page.request.get(path, { headers: { cookie: "ct_entered=1" } })).text();
    expect(again, path).not.toContain("data-entry-loader");
  }
});

test("never again in the same session: not on internal navigation, reload or a new page load", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(LOADER)).toHaveCount(0, { timeout: TAKE_MS + 3_000 });

  // Client-side navigation through the folder tabs: the same document, and the loader is never added.
  await page.evaluate(() => {
    (window as unknown as { sameDocument: boolean }).sameDocument = true;
    new MutationObserver(() => {
      if (document.querySelector("[data-entry-loader]")) document.documentElement.dataset.loaderSeen = "";
    }).observe(document.body, { childList: true, subtree: true });
  });
  for (const [name, url] of [["All bills", /\/bills$/], ["Calendar", /\/calendar$/], ["For you", /:\d+\/$/]] as const) {
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(url);
    await expect(page.locator("main h1")).toBeVisible();
  }
  expect(await page.evaluate(() => (window as unknown as { sameDocument?: boolean }).sameDocument)).toBe(true);
  expect(await page.evaluate(() => "loaderSeen" in document.documentElement.dataset)).toBe(false);

  // A reload, and a fresh page load of another address: the server leaves it out of the HTML.
  const reloaded = await page.reload();
  expect(await reloaded!.text()).not.toContain("data-entry-loader");
  await expect(page.locator(LOADER)).toHaveCount(0);
  const other = await page.goto("/bills/89R/HB2");
  expect(await other!.text()).not.toContain("data-entry-loader");
  await expect(page.locator(LOADER)).toHaveCount(0);
});

test("hidden from assistive technology, never takes focus, and any key ends it", async ({ page }) => {
  const release = await holdFonts(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const loader = page.locator(LOADER);
  await expect(loader).toBeVisible();
  await expect(loader).toHaveAttribute("aria-hidden", "true");
  await expect(loader).toHaveAttribute("inert", "");
  expect(await loader.locator("a, button, input, select, textarea, [tabindex]").count()).toBe(0);
  // Screen readers hear the page, not a loading message.
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  expect(await axeViolations(page)).toEqual([]);

  // Mid-take: the first Tab ends the loader and lands on "Skip to content".
  await page.waitForFunction(() => document.cookie.includes("ct_entered=1"));
  await expect(loader).toHaveAttribute("data-entry-loader", "showing");
  await page.keyboard.press("Tab");
  await expect(loader).toHaveCount(0, { timeout: 1_000 });
  await expect(page.locator(":focus")).toHaveText("Skip to content");
  release();
});

test("a click ends it at once, without acting on the page underneath", async ({ page }) => {
  const release = await holdFonts(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.cookie.includes("ct_entered=1"));
  await expect(page.locator(LOADER)).toBeVisible();
  await page.mouse.click(720, 450);
  await expect(page.locator(LOADER)).toHaveCount(0, { timeout: 1_000 });
  await expect(page).toHaveURL(/\/$/);
  release();
});

test("the take ends at 5 s even before the page is ready", async ({ page }) => {
  // Hydrated, but the page never becomes ready: the take ends on time anyway.
  const release = await holdFonts(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator(LOADER)).toBeVisible();
  await expect(page.locator(LOADER)).toHaveCount(0, { timeout: TAKE_MS + 2_000 });
  expect(await page.evaluate(() => performance.now())).toBeLessThan(TAKE_MS + 1_500);
  release();
});

test("the take ends at 5 s even if its script never runs", async ({ page }) => {
  // No script at all: the cover's own animation fades and hides it.
  const release = await holdScripts(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const loader = page.locator(LOADER);
  await expect(loader).toBeVisible();
  const started = Date.now();
  await expect(loader).toBeHidden({ timeout: TAKE_MS + 2_000 });
  expect(Date.now() - started).toBeLessThan(TAKE_MS + 1_000);
  expect(await loader.evaluate((el) => getComputedStyle(el).visibility)).toBe("hidden");
  // Hidden, it no longer stands between the reader and the page.
  expect(await page.evaluate(() => document.elementFromPoint(720, 450)?.closest("[data-entry-loader]") ?? null)).toBeNull();
  release();
});

test("reduced motion: the cabinet stands still, and the loader goes without a fade once the page has loaded", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const release = await holdScripts(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const loader = page.locator(LOADER);
  await expect(loader).toBeVisible();
  const motion = await loader.evaluate((el) => {
    const names = (sel: string) => [...el.querySelectorAll(sel)].map((n) => getComputedStyle(n).animationName);
    el.setAttribute("data-entry-loader", "leaving");
    const fade = getComputedStyle(el).transitionDuration;
    el.setAttribute("data-entry-loader", "showing");
    return { camera: names(".tca-cam"), parts: names(".tca-cam div"), sweep: names(".tca-sweep"), fade };
  });
  expect(motion.camera).toEqual(["none"]);
  expect(new Set(motion.parts)).toEqual(new Set(["none"]));
  expect(motion.sweep).toEqual(["none"]);
  expect(motion.fade).toBe("0s");
  release();
  // No take to wait for: gone as soon as the page has loaded, well before 5 s.
  await expect(loader).toHaveCount(0, { timeout: 2_000 });
  expect(await page.evaluate(() => performance.now())).toBeLessThan(TAKE_MS);
});

test("full motion: the camera and cabinet run once on a 5 s clock, and the loader fades out in 200 ms", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const release = await holdScripts(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const loader = page.locator(LOADER);
  const motion = await loader.evaluate((el) => {
    el.setAttribute("data-entry-loader", "leaving");
    const fade = getComputedStyle(el).transitionDuration;
    el.setAttribute("data-entry-loader", "showing");
    const anim = (sel: string) => {
      const cs = getComputedStyle(el.querySelector(sel)!);
      return `${cs.animationName} ${cs.animationDuration} ${cs.animationIterationCount}`;
    };
    return { camera: anim(".tca-cam"), drawer: anim(".tca-d2"), folder: anim(".tca-fa"), sweep: anim(".tca-sweep"), fade };
  });
  expect(motion).toEqual({
    camera: "tca-camera 5s 1",
    drawer: "tca-d2 5s 1",
    folder: "tca-fa 5s 1",
    sweep: "tca-sweep 2.5s 2",
    fade: "0.2s",
  });
  release();
  await expect(loader).toHaveCount(0, { timeout: TAKE_MS + 3_000 });
});

test("no layout shift, and the largest paint is the page's own", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { lcp: Element[]; shifts: number };
    w.lcp = [];
    w.shifts = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if ((e as unknown as { element: Element | null }).element) w.lcp.push((e as unknown as { element: Element }).element);
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        const shift = e as unknown as { value: number; sources?: { node?: Node }[] };
        // Only shifts that involve the loader or happen as it goes are counted against it.
        if (shift.sources?.some((s) => s.node instanceof Element && s.node.closest("[data-entry-loader]"))) w.shifts += shift.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  const release = await holdScripts(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const loader = page.locator(LOADER);
  await expect(loader).toBeVisible();
  const before = await page.evaluate(() => ({
    main: document.querySelector("main")!.getBoundingClientRect().top,
    width: document.documentElement.scrollWidth,
  }));
  // It takes no room in the page: its negative margin cancels its height.
  const box = await loader.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { position: cs.position, height: parseFloat(cs.height), margin: parseFloat(cs.marginBottom) };
  });
  expect(box.position).toBe("sticky");
  expect(box.height + box.margin).toBe(0);
  release();
  await expect(loader).toHaveCount(0, { timeout: TAKE_MS + 3_000 });
  const after = await page.evaluate(() => ({
    main: document.querySelector("main")!.getBoundingClientRect().top,
    width: document.documentElement.scrollWidth,
  }));
  expect(after).toEqual(before);
  expect(after.width).toBeLessThanOrEqual(1440);

  const result = await page.evaluate(() => {
    const w = window as unknown as { lcp: Element[]; shifts: number };
    const last = w.lcp.at(-1);
    return { inLoader: last ? !!last.closest(".tca-entry") : null, inMain: last ? !!last.closest("main") : null, shifts: w.shifts };
  });
  expect(result.inLoader).toBe(false);
  expect(result.inMain).toBe(true);
  expect(result.shifts).toBe(0);
});

for (const width of [320, 390, 768, 1440, 1920, 2560, 3440]) {
  test(`fits the window at ${width}px, 30% larger than the package (10% below 400px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 768 ? 700 : 1000 });
    const release = await holdScripts(page);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const loader = page.locator(LOADER);
    await expect(loader).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    // The track is 238px in the package; the cube, the track and the readout are centred in the window and whole.
    const parts = await page.evaluate(() =>
      [".tca-track", ".tca-dots"].map((sel) => {
        const r = document.querySelector(sel)!.getBoundingClientRect();
        return { sel, left: r.left, right: r.right, width: r.width, center: (r.left + r.right) / 2 };
      }),
    );
    const scale = width < 400 ? 1.1 : 1.3;
    expect(parts[0].width).toBeCloseTo(238 * scale, 0);
    for (const p of parts) {
      expect(p.left, p.sel).toBeGreaterThanOrEqual(0);
      expect(p.right, p.sel).toBeLessThanOrEqual(width);
      expect(Math.abs(p.center - width / 2), p.sel).toBeLessThan(2);
    }
    // At rest, before the camera moves, the glass cube is inside the window.
    const cube = await page.evaluate(() => {
      const faces = [...document.querySelectorAll(".tca-cube i")].map((f) => f.getBoundingClientRect());
      return { left: Math.min(...faces.map((r) => r.left)), right: Math.max(...faces.map((r) => r.right)) };
    });
    expect(cube.left).toBeGreaterThanOrEqual(0);
    expect(cube.right).toBeLessThanOrEqual(width);
    release();
    await expect(loader).toHaveCount(0, { timeout: TAKE_MS + 3_000 });
  });
}
