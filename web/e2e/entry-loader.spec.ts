import { expect, test, type Page } from "@playwright/test";
import { axeViolations } from "./helpers";

// The first-arrival loader (components/entry/entry-loader.tsx, lib/entry-loader.ts). playwright.config.ts gives every
// other test the "already arrived" cookie; these start as a new visitor, with no cookies at all.
test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1440, height: 900 } });

const LOADER = "[data-entry-loader]";
const MAX_MS = 8000;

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

test("first arrival: the loader covers the window from the first paint and goes once the page is ready", async ({ page }) => {
  const release = await holdScripts(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const loader = page.locator(LOADER);
  await expect(loader).toBeVisible();
  await expect(loader).toHaveAttribute("data-entry-loader", "showing");
  expect(await loader.boundingBox()).toEqual({ x: 0, y: 0, width: 1440, height: 900 });
  // The page is rendered underneath, complete, the whole time.
  await expect(page.locator("main h1")).toBeAttached();
  await expect(page.locator("main h1")).toContainText(/\S/);

  release();
  await expect(loader).toHaveCount(0, { timeout: 5_000 });
  await expect(page.locator("main h1")).toBeVisible();
  // Remembered for the browser session only: a session cookie, with no expiry.
  const cookie = await entered(page);
  expect(cookie?.value).toBe("1");
  expect(cookie?.expires).toBe(-1);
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
  await expect(page.locator(LOADER)).toHaveCount(0, { timeout: 5_000 });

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
  await expect(page.getByRole("status").filter({ hasText: /legislative records/ })).toHaveCount(0);
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  expect(await axeViolations(page)).toEqual([]);

  // Hydrated but not yet ready: the first Tab ends the loader and lands on "Skip to content".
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

test("never longer than one mechanism cycle, even before the page is ready", async ({ page }) => {
  // Hydrated, but the page never becomes ready: the script's limit removes it.
  const release = await holdFonts(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator(LOADER)).toBeVisible();
  await expect(page.locator(LOADER)).toHaveCount(0, { timeout: MAX_MS + 2_000 });
  const elapsed = await page.evaluate(() => performance.now());
  expect(elapsed).toBeLessThan(MAX_MS + 1_500);
  release();
});

test("never longer than one mechanism cycle, even if its script never runs", async ({ page }) => {
  // No script at all: the limit kept in CSS hides it.
  const release = await holdScripts(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const loader = page.locator(LOADER);
  await expect(loader).toBeVisible();
  const started = Date.now();
  await expect(loader).toBeHidden({ timeout: MAX_MS + 2_000 });
  expect(Date.now() - started).toBeLessThan(MAX_MS + 1_000);
  expect(await loader.evaluate((el) => getComputedStyle(el).visibility)).toBe("hidden");
  // Hidden, it no longer stands between the reader and the page.
  expect(await page.evaluate(() => document.elementFromPoint(720, 450)?.closest("[data-entry-loader]") ?? null)).toBeNull();
  release();
});

test("reduced motion: the cabinet stands still and the loader goes without a fade", async ({ page }) => {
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
  await expect(loader).toHaveCount(0, { timeout: 5_000 });
});

test("full motion: the cabinet moves and the loader fades out in 200 ms", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const release = await holdScripts(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const loader = page.locator(LOADER);
  const motion = await loader.evaluate((el) => {
    el.setAttribute("data-entry-loader", "leaving");
    const fade = getComputedStyle(el).transitionDuration;
    el.setAttribute("data-entry-loader", "showing");
    return { camera: getComputedStyle(el.querySelector(".tca-cam")!).animationName, fade };
  });
  expect(motion).toEqual({ camera: "tca-camera", fade: "0.2s" });
  release();
  await expect(loader).toHaveCount(0, { timeout: 5_000 });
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
  await expect(loader).toHaveCount(0, { timeout: 5_000 });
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

for (const width of [320, 390, 768, 1920, 2560, 3440]) {
  test(`fits the window at ${width}px with no overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 768 ? 700 : 1000 });
    const release = await holdScripts(page);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const loader = page.locator(LOADER);
    await expect(loader).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    // The cabinet and the status line are centred in the window and whole.
    const parts = await page.evaluate(() =>
      [".tca-cube", ".tca-msgs", ".tca-track", ".tca-cap"].map((sel) => {
        const r = document.querySelector(sel)!.getBoundingClientRect();
        return { sel, left: r.left, right: r.right, center: (r.left + r.right) / 2 };
      }),
    );
    for (const p of parts.slice(1)) {
      expect(p.left, p.sel).toBeGreaterThanOrEqual(0);
      expect(p.right, p.sel).toBeLessThanOrEqual(width);
      expect(Math.abs(p.center - width / 2), p.sel).toBeLessThan(2);
    }
    // Three sizes and two weights: the status lines are body text.
    const type = await page.evaluate(() =>
      [...document.querySelectorAll(".tca-msg, .tca-cap span")].map((el) => {
        const cs = getComputedStyle(el);
        return `${cs.fontSize} ${cs.fontWeight} ${cs.fontFamily.split(",")[0]}`;
      }),
    );
    for (const t of type) expect(t).toMatch(/^16px 400 .*sans/i);
    release();
    await expect(loader).toHaveCount(0, { timeout: 5_000 });
  });
}
