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
    typed: (el.textContent ?? "").slice(0, (el.textContent ?? "").length - (el.querySelector(".typewriter__rest")?.textContent ?? "").length),
    full: el.textContent ?? "",
    phase: (el.parentElement as HTMLElement).dataset.phase,
    // The cursor's line, against the headline's box: it never drops below the sentence onto the caption.
    cursorInside: (() => {
      const c = el.querySelector(".typewriter__cursor")!.getBoundingClientRect();
      const b = (el.parentElement as HTMLElement).getBoundingClientRect();
      // An empty inline box is the font's content height, a little taller than the line, so compare its middle.
      const middle = (c.top + c.bottom) / 2;
      return middle > b.top && middle < b.bottom;
    })(),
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
      expect(s.cursorInside, `cursor at ${t}ms, ${s.phase}`).toBe(true);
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

test("the reader can pause the headline: the sentence is held in full, nothing moves, and it plays again", async ({ page }) => {
  await open(page, 1440);
  const pause = page.getByRole("button", { name: "Pause the headline" });
  await expect(pause).toBeVisible();
  // Before the headline in reading and tab order.
  const [p, h] = await Promise.all([pause.boundingBox(), page.locator("#front").boundingBox()]);
  expect(p!.y + p!.height).toBeLessThanOrEqual(h!.y);
  await page.clock.runFor(3_000); // past the first hold, into deleting
  const before = (await page.locator("#front").boundingBox())!;
  await pause.click();
  const play = page.getByRole("button", { name: "Play the headline" });
  await expect(play).toHaveAttribute("aria-pressed", "true");
  const held = await live(page);
  expect(norm(held.typed)).toBe(norm(held.full));
  await expect(page.locator(".typewriter__cursor")).toBeHidden();
  await page.clock.runFor(10_000);
  expect(await live(page)).toEqual(held);
  expect((await page.locator("#front").boundingBox())!).toEqual(before);
  await play.click();
  await expect(page.getByRole("button", { name: "Pause the headline" })).toHaveAttribute("aria-pressed", "false");
  await page.clock.runFor(4_000);
  expect((await live(page)).typed).not.toBe(held.typed);
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(STILL);
});

test("with reduced motion there is nothing to pause, so no control", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, 390);
  await expect(page.getByRole("button", { name: /the headline/ })).toBeHidden();
});

// The introduction is one left-aligned column: the date, the headline, then its caption directly under it, at every
// width; the front page's sections are opened by space, not rules.
for (const width of [390, 768, 1280, 1920, 3440]) {
  test(`the introduction reads date, headline, caption on one left edge at ${width}px`, async ({ page }) => {
    await open(page, width);
    const date = (await page.locator(".front-intro__date").boundingBox())!;
    const title = (await page.locator("#front").boundingBox())!;
    const caption = page.locator(".front-intro__caption");
    await expect(caption).toContainText("Plain-language summaries of Texas bills, checked against each bill’s text.");
    const cap = (await caption.boundingBox())!;
    expect(Math.abs(date.x - title.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(cap.x - title.x)).toBeLessThanOrEqual(1);
    expect(title.y).toBeGreaterThan(date.y + date.height - 1);
    expect(cap.y).toBeGreaterThan(title.y + title.height - 1);
    expect(cap.y - (title.y + title.height)).toBeLessThanOrEqual(32);
    for (const id of ["#your-edition-heading", "#texas-heading"]) {
      const rule = await page.locator(id).evaluate((el) => getComputedStyle(el.closest(".section-head") ?? el).borderTopWidth);
      expect(rule, id).toBe("0px");
    }
  });
}
