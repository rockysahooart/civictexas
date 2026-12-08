import { expect, test, type Page } from "@playwright/test";
import { axeViolations, expectNoProblems, watchConsole } from "./helpers";

// The calendar (docs/calendar.md): the next date first, a month beside a chronological agenda, a key of event types
// that filters both, details with official sources in a dialog, and "For you" marked without overriding the type.
// Dates come from the database the server reads; tests that need a kind of date skip when there is none.

const TYPES = ["Committee meetings", "Sunset Commission", "Deadlines", "Laws take effect", "Sessions", "Elections"];
const SHORT = /^(Committee|Sunset|Deadline|Law|Session|Election)$/;
const texasToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());
const agendaDates = (page: Page) => page.locator(".calx__agenda .cal-item time").evaluateAll((els) => els.map((el) => el.getAttribute("datetime")!));

test("the Calendar shows the next date, this month and every date ahead in order", async ({ page }) => {
  const problems = watchConsole(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Calendar" }).click();
  await expect(page).toHaveURL(/\/calendar$/);
  await expect(page.getByRole("heading", { level: 1, name: "Calendar" })).toBeVisible();

  // The next date leads, even when this month is empty; it is never a cancelled meeting.
  const next = page.locator(".calx__next");
  await expect(next.getByRole("heading", { name: "Next on the calendar" })).toBeVisible();
  const lead = next.locator(".cal-next__lead");
  if (await lead.count()) {
    expect((await lead.locator("time").getAttribute("datetime"))! >= texasToday()).toBe(true);
    await expect(lead).not.toHaveAttribute("data-status", "cancelled");
  }

  // The month opens on this month.
  const month = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "America/Chicago" }).format(new Date());
  await expect(page.getByRole("table", { name: new RegExp(`^${month}`) })).toBeVisible();

  // The agenda: everything from today, in order, and each date names its type in words.
  await expect(page.getByRole("link", { name: "Coming up" })).toHaveAttribute("aria-current", "page");
  const dates = await agendaDates(page);
  expect(dates.length).toBeGreaterThan(0);
  expect(dates.every((d) => d >= texasToday())).toBe(true);
  expect(dates).toEqual([...dates].sort());
  for (const t of await page.locator(".calx__agenda .cal-type").allTextContents()) expect(t).toMatch(SHORT);
  await expectNoProblems(problems);
});

test("the key names each type, counts what is ahead and filters the month and agenda together", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/calendar?month=2027-03");
  const key = page.getByRole("group", { name: "Show" });
  await expect(key.locator(".cal-key__label")).toHaveText(TYPES);
  const deadlines = key.getByRole("button", { name: /^Deadlines/ });
  await expect(deadlines).toHaveAttribute("aria-pressed", "true");
  const shown = () => page.locator('.calx__agenda .cal-item[data-kind="deadline"], .calx__month .cal-chip[data-kind="deadline"]').count();
  expect(await shown()).toBeGreaterThan(0);

  await deadlines.click();
  await expect(deadlines).toHaveAttribute("aria-pressed", "false");
  expect(await shown()).toBe(0);
  await expect(page.locator('.calx__agenda .cal-item:not([data-kind="deadline"])').first()).toBeVisible();
  await key.getByRole("button", { name: "Show every type" }).click();
  await expect(deadlines).toHaveAttribute("aria-pressed", "true");
  expect(await shown()).toBeGreaterThan(0);
});

test("an event opens its details, with how certain it is and its official source, and closes back", async ({ page }) => {
  const problems = watchConsole(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/calendar");
  const item = page.locator(".calx__agenda .cal-item").first();
  const title = (await item.locator(".cal-item__title").textContent())!.trim();
  await item.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { level: 2 })).toHaveText(title);
  await expect(dialog.locator(".cal-facts dt")).toContainText(["When", "How certain"]);
  await expect(dialog.getByRole("heading", { name: "Sources" })).toBeVisible();
  // A date opened is linked by its address.
  expect(new URL(page.url()).hash.length).toBeGreaterThan(1);
  const linked = page.url();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(new URL(page.url()).hash).toBe("");

  // The address opens the same date.
  await page.goto(linked);
  await expect(page.getByRole("dialog").getByRole("heading", { level: 2 })).toHaveText(title);
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expectNoProblems(problems);
});

test("a posted meeting links its notice and says how to take part", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/calendar?view=past");
  // Meetings from posted notices link the notice; those known only from bill histories link the bill.
  const posted = page.locator('.calx__agenda .cal-item[data-kind="hearing"]');
  test.skip((await posted.count()) === 0, "no committee meetings on the calendar");
  const dialog = page.getByRole("dialog");
  for (const item of (await posted.all()).slice(0, 12)) {
    await item.click();
    await expect(dialog).toBeVisible();
    const source = dialog.locator('a[href*="capitol.texas.gov/tlodocs/"]').first();
    if (await source.count()) {
      await expect(source).toHaveAttribute("href", /^https:\/\/capitol\.texas\.gov\/tlodocs\/\w+\/schedules\/html\/C\d+\.HTM$/i);
      await expect(dialog.getByRole("heading", { name: "How to take part" })).toBeVisible();
      return;
    }
    await page.keyboard.press("Escape");
  }
  test.skip(true, "no posted notices synced");
});

test("tentative, conditional and cancelled dates differ by more than colour", async ({ page }) => {
  await page.goto("/calendar?view=past");
  const styleOf = (sel: string) =>
    page.locator(sel).first().evaluate((el) => ({ border: getComputedStyle(el).borderLeftStyle, label: el.querySelector(".cal-labels")?.textContent ?? "" }));
  const tentative = page.locator('.cal-item[data-tier="tentative"]');
  if (await tentative.count()) expect(await styleOf('.cal-item[data-tier="tentative"]')).toMatchObject({ border: "dashed", label: expect.stringMatching(/Tentative|Expected/) });
  const conditional = page.locator('.cal-item[data-tier="conditional"]');
  if (await conditional.count()) expect(await styleOf('.cal-item[data-tier="conditional"]')).toMatchObject({ border: "dotted", label: expect.stringContaining("Conditional") });
  const cancelled = page.locator('.cal-item[data-status="cancelled"]');
  if (await cancelled.count()) {
    expect((await styleOf('.cal-item[data-status="cancelled"]')).label).toContain("Cancelled");
    await expect(cancelled.first().locator(".cal-item__title")).toHaveCSS("text-decoration-line", "line-through");
  }
  const confirmed = page.locator('.cal-item[data-tier="confirmed"]:not([data-status])');
  if (await confirmed.count()) expect((await styleOf('.cal-item[data-tier="confirmed"]:not([data-status])')).border).toBe("solid");
});

test("the month pages between months and points to the next date when it is empty", async ({ page }) => {
  const problems = watchConsole(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/calendar?month=2027-03");
  const table = page.getByRole("table", { name: /^March 2027/ });
  await expect(table.getByRole("columnheader")).toHaveCount(7);
  await expect(table.locator("td .cal-table__day")).toHaveCount(31);
  // The regular session's day 60 is March 12, 2027, counted from its January 12 start.
  await expect(table.locator("td").filter({ hasText: /^12/ }).locator('.cal-chip[data-kind="deadline"]')).toHaveCount(1);
  await page.getByRole("link", { name: /April 2027/ }).click();
  await expect(page.getByRole("table", { name: /^April 2027/ })).toBeVisible();
  // A malformed month falls back to this one.
  await page.goto("/calendar?month=2027-13");
  await expect(page.getByRole("table")).toBeVisible();
  // A month with nothing in it says so and links the next date.
  await page.goto("/calendar?month=2026-11");
  const empty = page.locator(".cal-grid__empty");
  if (await empty.count()) await expect(empty.getByRole("link", { name: /^Next:/ })).toBeVisible();
  await expectNoProblems(problems);
});

test("phones read the agenda, with the next date first", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/calendar?month=2027-03");
  await expect(page.getByRole("table")).toBeHidden();
  const next = await page.locator(".calx__next").boundingBox();
  const agenda = await page.locator(".calx__agenda").boundingBox();
  expect(agenda!.y).toBeGreaterThan(next!.y);
  await expect(page.locator(".calx__agenda .cal-item").first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("the past lists earlier dates, newest first", async ({ page }) => {
  await page.goto("/calendar?view=past");
  await expect(page.getByRole("link", { name: "Earlier" })).toHaveAttribute("aria-current", "page");
  const dates = await agendaDates(page);
  expect(dates.length).toBeGreaterThan(0);
  expect(dates.every((d) => d < texasToday())).toBe(true);
  expect(dates).toEqual([...dates].sort().reverse());
  // The 89th Legislature's dates, counted from its recorded start and end.
  for (const d of ["2025-01-14", "2025-03-14", "2025-06-02", "2025-06-22"]) await expect(page.locator(`.calx__agenda time[datetime="${d}"]`).first()).toBeAttached();
});

test("For you marks relevant dates and narrows without dropping everyone's dates", async ({ page }) => {
  await page.goto("/calendar?month=2027-03");
  const mine = page.getByRole("checkbox", { name: "Only what’s relevant to you" });
  await expect(mine).toBeDisabled(); // nothing chosen yet
  await expect(page.locator(".cal-foryou")).toHaveCount(0);

  await page.addInitScript(() => localStorage.setItem("texcivic.edition.v2", JSON.stringify({ choices: ["renter", "teacher", "parent"], remember: true, lastVisit: null })));
  await page.goto("/calendar?month=2027-03");
  await expect(mine).toBeEnabled();
  const everyone = await page.locator('.calx__agenda .cal-item:is([data-kind="session"], [data-kind="deadline"])').count();
  await mine.check();
  await expect(page.getByRole("heading", { name: "Next for you" })).toBeVisible();
  await expect(page.locator('.calx__agenda .cal-item:is([data-kind="session"], [data-kind="deadline"])')).toHaveCount(everyone);
  // Whatever else stays is marked For you, and keeps its type's colour.
  for (const item of await page.locator('.calx__agenda .cal-item:not([data-kind="session"]):not([data-kind="deadline"])').all()) {
    await expect(item.locator(".cal-foryou")).toHaveText("For you");
    await expect(item.locator(".cal-type")).toHaveText(SHORT);
  }
  await mine.uncheck();
  await expect(page.getByRole("heading", { name: "Next on the calendar" })).toBeVisible();
});

test("the details dialog, the filtered key and For you marks pass axe", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => localStorage.setItem("texcivic.edition.v2", JSON.stringify({ choices: ["teacher", "parent", "renter"], remember: true, lastVisit: null })));
  await page.goto("/calendar?view=past&month=2026-09", { waitUntil: "networkidle" });
  await page.getByRole("group", { name: "Show" }).getByRole("button", { name: /^Laws take effect/ }).click();
  expect(await axeViolations(page)).toEqual([]);
  await page.locator(".calx__agenda .cal-item").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);
});
