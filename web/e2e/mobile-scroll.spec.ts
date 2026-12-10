import { expect, test, type Page } from "@playwright/test";
import { axeViolations, watchConsole } from "./helpers";

// Phones and tablets: less scrolling (docs/design-system.md, "Phones: less scrolling"). Below 1024px a page shows what
// the reader's current step needs, and the rest is one deliberate tap away: groups of controls open in a bottom sheet
// (components/sheet.tsx) instead of pushing the page down; the Legislature shows one chamber at a time; the calendar's
// agenda starts with three months; and the front page's stage 2 is the choosing alone. From 1024px, and without script, every page is laid out as before.
const PHONE = { width: 390, height: 844 };
const SHORT = { width: 390, height: 664 };
const TABLET = { width: 768, height: 1024 };
const DESKTOP = { width: 1440, height: 900 };

const STAGES = "/#your-edition";
const sheet = (page: Page) => page.locator("dialog.sheet");

/** The page's own height in screens. */
const screens = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight / window.innerHeight);

test.describe("bottom sheets", () => {
  test("All bills: the filters open in a sheet on phones, and the results stay in the first screen", async ({ page }) => {
    const problems = watchConsole(page);
    await page.setViewportSize(PHONE);
    await page.goto("/bills?session=90R");
    const trigger = page.getByTestId("bill-filters").getByRole("button", { name: /Filter and sort/ });
    await expect(trigger).toBeVisible();
    await expect(trigger).toContainText("(1 active)");
    // With a filter in use the controls no longer open in the page: the results heading is in the first screen.
    await expect(page.getByLabel("Session")).toBeHidden();
    const heading = await page.locator("#results-heading").boundingBox();
    expect(heading!.y + heading!.height).toBeLessThanOrEqual(PHONE.height);

    await trigger.click();
    await expect(sheet(page)).toBeVisible();
    await expect(sheet(page).getByRole("heading", { name: "Filter and sort" })).toBeVisible();
    await expect(page.getByLabel("Session")).toBeVisible();
    // Modal: focus is in the sheet, and the page behind it doesn't scroll.
    expect(await page.evaluate(() => document.activeElement?.closest("dialog.sheet") !== null)).toBe(true);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe("hidden");
    await sheet(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    const box = await sheet(page).boundingBox();
    expect(Math.round(box!.y + box!.height)).toBeLessThanOrEqual(PHONE.height);
    expect(box!.height).toBeLessThanOrEqual(PHONE.height * 0.86);
    expect(await axeViolations(page)).toEqual([]);

    // Escape closes it and returns focus to the row that opened it.
    await page.keyboard.press("Escape");
    await expect(sheet(page)).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");

    // Its controls still submit the search.
    await trigger.click();
    await page.getByLabel("Filed in").selectOption("senate");
    await sheet(page).getByRole("button", { name: "Apply filters" }).click();
    await expect(page).toHaveURL(/chamber=senate/);
    await expect(page.getByRole("list", { name: "Active filters" })).toContainText("Filed in the Senate");
    expect(problems).toEqual([]);
  });

  test("All bills: a tap on the dimmed page and Close both close the sheet", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto("/bills");
    const trigger = page.getByTestId("bill-filters").getByRole("button", { name: /Filter and sort/ });
    await trigger.click();
    await expect(sheet(page)).toBeVisible();
    await page.mouse.click(PHONE.width / 2, 40);
    await expect(sheet(page)).toBeHidden();
    await trigger.click();
    await sheet(page).getByRole("button", { name: "Close" }).click();
    await expect(sheet(page)).toBeHidden();
  });

  test("All bills: from 1024px the filters are a disclosure in the page, open while one is in use", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto("/bills?session=90R");
    await expect(page.getByTestId("bill-filters").locator(".sheet-trigger")).toBeHidden();
    await expect(page.getByTestId("bill-filters").locator("details")).toHaveAttribute("open", "");
    await expect(page.getByLabel("Session")).toBeVisible();
    await expect(sheet(page)).toHaveCount(0);
  });

  test("Calendar: one row says what is shown and opens the filters in a sheet", async ({ page }) => {
    const problems = watchConsole(page);
    await page.setViewportSize(PHONE);
    await page.goto("/calendar");
    const trigger = page.getByTestId("calendar-filters").getByRole("button", { name: /^Show/ });
    await expect(trigger).toHaveText(/Show every type/);
    await expect(page.locator(".cal-key")).toBeHidden();
    await trigger.click();
    await expect(sheet(page)).toBeVisible();
    // The filters act at once; the row says so when the sheet closes.
    await sheet(page).locator(".cal-key__type").first().click();
    await expect(sheet(page).locator(".cal-key__type").first()).toHaveAttribute("aria-pressed", "false");
    await sheet(page).getByRole("button", { name: "Done" }).click();
    await expect(sheet(page)).toBeHidden();
    await expect(trigger).toHaveText(/Show 5 of 6 types/);
    await expect(trigger).toBeFocused();
    expect(problems).toEqual([]);
  });

  test("Calendar from 1024px: the filters sit in the sidebar", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto("/calendar");
    await expect(page.locator(".cal-key")).toBeVisible();
    await expect(page.getByTestId("calendar-filters").locator(".sheet-trigger")).toBeHidden();
  });

  test("Sources and transparency: the contents stay under the masthead and go to a section", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto("/transparency");
    const trigger = page.getByTestId("transparency-contents").getByRole("button", { name: /On this page/ });
    await expect(trigger).toBeVisible();
    // Far down the page the row is still in reach, under the masthead.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2));
    const row = await trigger.boundingBox();
    const masthead = await page.locator("header.masthead").boundingBox();
    expect(Math.abs(row!.y - (masthead!.y + masthead!.height))).toBeLessThanOrEqual(2);
    await trigger.click();
    await expect(sheet(page)).toBeVisible();
    await sheet(page).getByRole("link", { name: "Privacy" }).click();
    await expect(sheet(page)).toBeHidden();
    await expect(page).toHaveURL(/#privacy$/);
    await expect(page.locator("#privacy")).toBeInViewport();
  });
});

test.describe("one chamber at a time", () => {
  test("Legislature on phones: House or Senate on a tab switch", async ({ page }) => {
    const problems = watchConsole(page);
    await page.setViewportSize(PHONE);
    await page.goto("/legislature");
    const tabs = page.getByRole("tablist", { name: "Chamber" });
    await expect(tabs.getByRole("tab")).toHaveText(["House", "Senate"]);
    await expect(tabs.getByRole("tab", { name: "House" })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#house")).toBeVisible();
    await expect(page.locator("#senate")).toBeHidden();
    await tabs.getByRole("tab", { name: "Senate" }).click();
    await expect(page.locator("#senate")).toBeVisible();
    await expect(page.locator("#house")).toBeHidden();
    // Arrow keys move between the tabs.
    await page.keyboard.press("ArrowLeft");
    await expect(tabs.getByRole("tab", { name: "House" })).toBeFocused();
    await expect(page.locator("#house")).toBeVisible();
    for (const tab of await tabs.getByRole("tab").all()) expect((await tab.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await axeViolations(page)).toEqual([]);
    expect(problems).toEqual([]);
  });

  test("Legislature: a link to #senate shows the Senate", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto("/legislature#senate");
    await expect(page.getByRole("tab", { name: "Senate" })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#senate")).toBeVisible();
  });

  test("Legislature from 1024px: both chambers, no switch", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto("/legislature");
    await expect(page.getByRole("tablist")).toHaveCount(0);
    await expect(page.locator(".chamber-tabs")).toBeHidden();
    await expect(page.locator("#house")).toBeVisible();
    await expect(page.locator("#senate")).toBeVisible();
  });
});

test.describe("calendar agenda", () => {
  test("phones list three months, then the rest in place on request", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto("/calendar");
    const months = page.locator(".calx__agenda .cal-agenda-month");
    const later = page.getByRole("button", { name: /^Show \d+ later dates?$/ });
    test.skip((await months.count()) <= 3, "Three months or fewer ahead");
    await expect(months.filter({ visible: true })).toHaveCount(3);
    // "After that" repeats the agenda's first dates, so phones leave it out of the upcoming view.
    await expect(page.locator(".cal-next__after")).toBeHidden();
    await later.click();
    await expect(later).toHaveCount(0);
    expect(await months.filter({ visible: true }).count()).toBe(await months.count());
    await expect(months.nth(3).locator("h3")).toBeFocused();
  });

  test("from 1024px every month is listed", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto("/calendar");
    const months = page.locator(".calx__agenda .cal-agenda-month");
    expect(await months.filter({ visible: true }).count()).toBe(await months.count());
    await expect(page.locator(".cal-agenda-more")).toBeHidden();
  });
});

test.describe("front page", () => {
  test("stage 2 on phones is the choosing alone, and stays short", async ({ page }) => {
    for (const size of [PHONE, SHORT, TABLET]) {
      await page.setViewportSize(size);
      await page.goto(STAGES);
      await expect(page.locator("#your-edition")).toBeVisible();
      await expect(page.locator("#find")).toBeHidden();
      expect(await screens(page)).toBeLessThan(2.5);
    }
    // Stage 1 still leads to everything.
    await page.goto("/");
    await expect(page.locator("#find")).toBeAttached();
  });

  test("story previews on phones name the first group and how many more", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto("/");
    const who = page.locator(".story__who").filter({ has: page.locator("li:nth-child(2)") }).first();
    await expect(who.locator("li").first()).toBeVisible();
    await expect(who.locator("li").nth(1)).toBeHidden();
    const total = await who.locator("li").count();
    const narrow = who.locator(".story__and--narrow");
    await expect(narrow).toBeVisible();
    // Every group is still one tap away, under More details.
    const n = Number((await narrow.innerText()).replace(/\D/g, ""));
    expect(n).toBeGreaterThanOrEqual(total - 1);

    await page.setViewportSize(DESKTOP);
    await expect(who.locator("li").nth(1)).toBeVisible();
    await expect(narrow).toBeHidden();
  });
});
