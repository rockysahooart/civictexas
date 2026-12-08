import { expect, test } from "@playwright/test";
import { expectNoProblems, watchConsole } from "./helpers";

// The calendar: a fourth core tab, upcoming / by month / past, every date marked with how certain it is, and an
// optional narrowing to the bills relevant to what a visitor chose on For you (matched in the browser).

test("the Calendar is a core tab and lists upcoming dates with how certain each is", async ({ page }) => {
  const problems = watchConsole(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Calendar" }).click();
  await expect(page).toHaveURL(/\/calendar$/);
  await expect(page.getByRole("heading", { level: 1, name: "Calendar" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Upcoming" })).toHaveAttribute("aria-current", "page");

  // The legend names all four kinds of certainty, and every date carries one of them in words.
  const legend = page.locator(".cal-legend dt");
  await expect(legend).toHaveText(["Official record", "Set by law", "Expected", "If passed"]);
  const events = page.locator(".cal-event");
  expect(await events.count()).toBeGreaterThan(0);
  for (const e of await events.all()) await expect(e.locator(".cal-certainty, .cal-certainty--open").first()).toHaveText(/^(Official record|Set by law|Expected|If passed)$/);

  // Upcoming means on or after today, in order.
  const dates = await page.locator(".cal-event time").evaluateAll((els) => els.map((el) => el.getAttribute("datetime")!));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());
  expect(dates.every((d) => d >= today)).toBe(true);
  expect(dates).toEqual([...dates].sort());
  await expectNoProblems(problems);
});

test("dates that could still move say so, and are set apart without colour", async ({ page }) => {
  await page.goto("/calendar");
  const open = page.locator('.cal-event[data-certainty="expected"], .cal-event[data-certainty="conditional"]').first();
  test.skip((await open.count()) === 0, "no expected or conditional dates on the calendar now");
  await expect(open.locator("time")).toHaveCSS("font-style", "italic");
  const settled = page.locator('.cal-event[data-certainty="official"], .cal-event[data-certainty="law"]').first();
  if (await settled.count()) await expect(settled.locator("time")).toHaveCSS("font-style", "normal");
});

test("the month view lays out a month and lists its dates, and pages between months", async ({ page }) => {
  const problems = watchConsole(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/calendar?view=month&month=2027-03");
  await expect(page.getByRole("link", { name: "By month" })).toHaveAttribute("aria-current", "page");
  const table = page.getByRole("table", { name: "March 2027" });
  await expect(table).toBeVisible();
  await expect(table.getByRole("columnheader")).toHaveCount(7);
  await expect(table.locator("td .cal-table__day")).toHaveCount(31);
  // The regular session's day 60 is March 12, 2027, counted from its January 12 start.
  await expect(page.locator('.cal-event time[datetime="2027-03-12"]')).toBeVisible();
  await page.getByRole("link", { name: /April 2027/ }).click();
  await expect(page.getByRole("table", { name: "April 2027" })).toBeVisible();
  // A malformed month falls back to a real one.
  await page.goto("/calendar?view=month&month=2027-13");
  await expect(page.getByRole("table")).toBeVisible();
  await expectNoProblems(problems);
});

test("phones read the month as a list", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/calendar?view=month&month=2027-03");
  await expect(page.getByRole("table")).toBeHidden();
  await expect(page.locator('.cal-event time[datetime="2027-03-12"]')).toBeVisible();
  const box = await page.locator(".cal__main").boundingBox();
  const key = await page.locator(".cal__key").boundingBox();
  expect(key!.y, "the legend follows the dates on phones").toBeGreaterThan(box!.y);
});

test("the past view lists earlier dates, newest first", async ({ page }) => {
  await page.goto("/calendar?view=past");
  const dates = await page.locator(".cal-event time").evaluateAll((els) => els.map((el) => el.getAttribute("datetime")!));
  expect(dates.length).toBeGreaterThan(0);
  expect(dates).toEqual([...dates].sort().reverse());
  // The 89th Legislature's deadlines, counted from its recorded start and end.
  for (const d of ["2025-01-14", "2025-03-14", "2025-06-02", "2025-06-22", "2025-09-01"]) await expect(page.locator(`.cal-event time[datetime="${d}"]`).first()).toBeAttached();
});

test("narrowing to a visitor's choices keeps everyone's dates and only their bills", async ({ page }) => {
  await page.goto("/calendar");
  const mine = page.getByRole("checkbox", { name: "Only bills relevant to you" });
  await expect(mine).toBeDisabled(); // nothing chosen yet

  // A remembered choice, as For you stores it when "Remember on this device" is ticked.
  await page.addInitScript(() => localStorage.setItem("texcivic.edition.v2", JSON.stringify({ choices: ["taxes"], remember: true, lastVisit: null })));
  await page.goto("/calendar");
  const everyone = await page.locator('.cal-event:not(:has(.cal-bills)):not(:has(.cal-more))').count();
  const before = await page.locator(".cal-event").count();
  await mine.check();
  await expect(page.getByRole("status").filter({ hasText: "Showing dates for bills relevant to you" })).toBeAttached();
  expect(await page.locator('.cal-event:not(:has(.cal-bills)):not(:has(.cal-more))').count()).toBe(everyone);
  expect(await page.locator(".cal-event").count()).toBeLessThanOrEqual(before);
  await mine.uncheck();
  await expect(page.locator(".cal-event")).toHaveCount(before);
});
