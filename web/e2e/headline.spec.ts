import { expect, test, type Page } from "@playwright/test";

// The front page headline types three sentences in turn (components/edition/typewriter-headline.tsx). The box is held
// to the tallest sentence, so nothing on the page moves; screen readers hear one stable headline; reduced motion shows
// that headline still, with no cursor. Timers run on Playwright's clock, so a full lap takes no real time.
const SENTENCES = ["What could change for you in Texas?", "Explore legislation relevant to your life.", "Know what’s being proposed on your behalf."];
const STILL = /^Explore legislation relevant to your\slife\.$/;
const norm = (s: string) => s.replace(/ /g, " ");

async function open(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.clock.install();
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
}

const live = (page: Page) =>
  page.locator(".typewriter__live").evaluate((el) => ({
    typed: el.firstChild?.nodeType === 3 ? el.firstChild.textContent ?? "" : "",
    full: el.textContent ?? "",
    phase: (el.parentElement as HTMLElement).dataset.phase,
  }));

test("one h1, with one stable accessible headline", async ({ page }) => {
  await open(page, 1440);
  await expect(page.locator("h1")).toHaveCount(1);
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveAccessibleName(STILL);
  await expect(page.locator("#front .typewriter")).toHaveAttribute("aria-hidden", "true");
  // The section is named by the same words, and they don't change as the sentences are typed.
  await expect(page.getByRole("region", { name: STILL })).toHaveCount(1);
  await page.clock.runFor(9_000);
  await expect(h1).toHaveAccessibleName(STILL);
});

for (const width of [390, 768, 1440, 3440]) {
  test(`types each sentence in turn in one place, with no layout shift, at ${width}px`, async ({ page }) => {
    await open(page, width);
    const box = async () => {
      const h = (await page.locator("#front").boundingBox())!;
      const next = (await page.locator("#your-edition-heading").boundingBox())!;
      return `${h.x},${h.y},${h.width},${h.height}|${next.y}`;
    };
    const first = await box();
    const held = new Set<string>();
    let deleted = false;
    // One lap is about 22 seconds; step through more than one, a tenth of a second at a time.
    for (let t = 0; t < 26_000; t += 100) {
      await page.clock.runFor(100);
      const s = await live(page);
      const full = norm(s.full);
      expect(SENTENCES).toContain(full);
      // Typed from the left: what shows is always the start of the sentence.
      expect(full.startsWith(norm(s.typed))).toBe(true);
      if (s.phase === "holding") held.add(full);
      if (s.phase === "resting") {
        expect(s.typed).toBe("");
        deleted = true;
      }
      expect(await box(), `at ${t}ms`).toBe(first);
    }
    expect([...held].sort()).toEqual([...SENTENCES].sort());
    expect(deleted).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
}

test("every sentence keeps at least two words on its last line", async ({ page }) => {
  for (const width of [320, 390, 768, 1024, 1440, 1920, 2560, 3440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const lasts = await page.locator(".typewriter__measure").evaluateAll((els) =>
      els.map((el) => {
        const n = el.firstChild!;
        const words: { top: number; t: string }[] = [];
        for (const m of (n.textContent ?? "").matchAll(/\S+/g)) {
          const r = document.createRange();
          r.setStart(n, m.index!);
          r.setEnd(n, m.index! + m[0].length);
          words.push({ top: Math.round(r.getClientRects()[0].top), t: m[0] });
        }
        const bottom = Math.max(...words.map((w) => w.top));
        return words.filter((w) => w.top === bottom).length + (words.some((w) => w.top !== bottom) ? 0 : 99);
      }),
    );
    for (const n of lasts) expect(n, `${width}px`).toBeGreaterThanOrEqual(2);
  }
});

test("reduced motion: the still headline, no cursor, nothing typed", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, 1440);
  await expect(page.locator(".typewriter__live")).toBeHidden();
  await expect(page.locator(".typewriter__cursor")).toBeHidden();
  const shown = await page.locator(".typewriter__measure").evaluateAll((els) =>
    els.filter((el) => getComputedStyle(el).visibility === "visible").map((el) => el.textContent),
  );
  expect(shown.map((s) => norm(s ?? ""))).toEqual([SENTENCES[1]]);
  const before = (await page.locator("#front").boundingBox())!;
  await page.clock.runFor(10_000);
  expect((await live(page)).phase).toBe("holding");
  expect((await page.locator("#front").boundingBox())!).toEqual(before);
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(STILL);
});
