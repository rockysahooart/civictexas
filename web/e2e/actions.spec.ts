import { expect, test, type Locator } from "@playwright/test";

// The hierarchy of actions on a story card and the table-of-contents links (docs/design-system.md "Story cards" and
// "Links"). On desktop: one primary action, "Read bill", a solid cobalt pill; "More details" a text button in ink;
// the official record inside More details; the bill's number a fact, not a second link to the same page. Lists of bills read as a table of contents: ink at rest, cobalt and
// underlined on hover and keyboard focus, and a faint underline where there is no hover.

const COBALT = "rgb(37, 79, 160)";
const INK = "rgb(81, 90, 103)"; // --ink, body copy (#515a67)
const MUTED = "rgb(94, 105, 120)"; // --ink-muted (#5e6978)

const style = (l: Locator) =>
  l.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { color: cs.color, line: cs.textDecorationLine };
  });

test("every story card has one primary action, Read bill, and no second link to the same page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const stories = page.locator("#texas article.story");
  await expect(stories.first()).toBeVisible();
  // Four stories follow "Show 4 more bills"; open them so every card is checked.
  await page.locator("#texas .edition__more > summary").click();
  const n = await stories.count();
  expect(n).toBeGreaterThan(3);
  for (let i = 0; i < n; i++) {
    const story = stories.nth(i);
    const read = story.getByRole("link", { name: /^Read bill [A-Z]+ \d+$/ });
    await expect(read).toHaveCount(1);
    const href = await read.getAttribute("href");
    expect(href).toMatch(/^\/bills\//);
    // The headline goes there too (the conventional way into a story); nothing else in the card does.
    const same = await story.locator(`a[href="${href}"]`).count();
    expect(same).toBe(2);
    await expect(story.locator(".story__status a")).toHaveCount(0);
    await expect(story.locator(".story__status .story__id")).toHaveText(/^[A-Z]+ \d+$/);
    // Read bill comes before Details, in reading and tab order.
    const summary = story.locator("details.story__more > summary");
    await expect(summary).toHaveText(/^More details/);
    const [r, d] = await Promise.all([read.boundingBox(), summary.boundingBox()]);
    expect(d!.x).toBeGreaterThan(r!.x + r!.width);
    expect(Math.abs(d!.y - r!.y)).toBeLessThanOrEqual(1);
    // The official record, once, inside More details; the card's own record has no links.
    await expect(story.locator('a[rel="external"]:visible')).toHaveCount(0);
    await expect(story.locator('.story__record a')).toHaveCount(0);
    await expect(story.locator('.story__details a[rel="external"]')).toHaveAttribute("href", /capitol\.texas\.gov/);
  }
  const first = stories.first();
  const read = first.getByRole("link", { name: /^Read bill/ });
  const button = await read.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { bg: cs.backgroundColor, color: cs.color, height: el.getBoundingClientRect().height, radius: parseFloat(cs.borderTopLeftRadius) };
  });
  expect(button.bg).toBe(COBALT);
  expect(button.color).toBe("rgb(250, 250, 248)");
  expect(button.height).toBeGreaterThanOrEqual(40);
  expect(button.radius).toBeGreaterThanOrEqual(button.height / 2); // a pill
  const more = first.locator("details.story__more > summary");
  expect(await more.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  expect((await style(more)).color).toBe(INK);
  expect((await style(first.locator(".story__status .story__fact").first())).color).toBe(MUTED);
  // The part about the reader sits on a tint; the card itself does not.
  const tint = await first.locator(".story__relevance").evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(tint).not.toBe(await first.evaluate((el) => getComputedStyle(el).backgroundColor));
  // Opened, More details runs the card's measure under both actions.
  await more.click();
  const details = first.locator(".story__details");
  await expect(details).toContainText("Official title:");
  const [box, r] = await Promise.all([details.boundingBox(), read.boundingBox()]);
  expect(box!.y).toBeGreaterThan(r!.y + r!.height - 1);
});

test("phones keep the open list: Read bill as a text link, and the official record under More details", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const story = page.locator("#texas article.story").first();
  await expect(story).toBeVisible();
  const read = story.getByRole("link", { name: /^Read bill/ });
  expect(await read.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  expect((await style(read)).color).toBe(COBALT);
  expect(await read.evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  await expect(story.locator(".story__record a")).toHaveCount(0);
  await story.locator("details.story__more > summary").click();
  await expect(story.locator('.story__details a[rel="external"]')).toBeVisible();
});

test("who a story is relevant to: one group a line, never run together with semicolons", async ({ page }) => {
  await page.goto("/");
  const who = page.locator("#texas .story__who").first();
  await expect(who).toBeVisible();
  await expect(who.locator("li").first()).toBeVisible();
  expect(await who.innerText()).not.toContain(";");
});

test("By topic reads as a table of contents: ink at rest, cobalt and underlined on hover and focus", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  // The topics are one step away under "By topic" (components/more.tsx).
  await page.locator("#texas details.more:has(.themes) > summary").click();
  const link = page.locator(".themes .toc-link").first();
  await link.scrollIntoViewIfNeeded();
  expect(await style(link)).toEqual({ color: INK, line: "none" });
  await link.hover();
  await expect.poll(() => style(link)).toEqual({ color: COBALT, line: "underline" });
  await page.mouse.move(0, 0);
  await expect.poll(() => style(link)).toEqual({ color: INK, line: "none" });
  await link.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  await expect.poll(() => style(link)).toEqual({ color: COBALT, line: "underline" });
  // The category heading carries more weight than its links; the count stays secondary.
  const theme = page.locator(".theme").first();
  const weight = (l: Locator) => l.evaluate((el) => Number(getComputedStyle(el).fontWeight));
  expect(await weight(theme.locator("h4"))).toBeGreaterThan(await weight(link));
  expect((await style(theme.locator("h4 span"))).color).toBe(MUTED);
});

test.describe("on a touch screen", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("table-of-contents links keep an underline, since there is no hover", async ({ page }) => {
    await page.goto("/");
    await page.locator("#texas details.more:has(.themes) > summary").click();
    const link = page.locator(".themes .toc-link").first();
    await link.scrollIntoViewIfNeeded();
    expect((await style(link)).line).toBe("underline");
  });
});
