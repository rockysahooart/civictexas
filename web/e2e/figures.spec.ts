import { type Page, expect, test } from "@playwright/test";
import { expectNoProblems, horizontalOverflow, watchConsole } from "./helpers";

// Seats in whichever diagram is showing at this width (semicircle or grid).
const visibleSeats = (page: Page, scope = "body") => page.locator(`${scope} svg:visible [data-seat]`);

test.describe("Legislature figures", () => {
  test("chamber seats match the member records and never call a seat vacant", async ({ page }) => {
    const problems = watchConsole(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/legislature");
    for (const [id, seats] of [["#house", 150], ["#senate", 31]] as const) {
      await expect(visibleSeats(page, id)).toHaveCount(seats);
      const labels = await visibleSeats(page, id).evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") ?? ""));
      const recorded = labels.filter((l) => l !== "Seat with no member record").length;
      // The written caption states the same count the graphic draws.
      await expect(page.locator(`${id} figcaption`)).toContainText(`${recorded} of ${seats} seats have a member record`);
      for (const party of ["Democratic", "Republican"]) {
        const n = labels.filter((l) => l.includes(`, ${party},`)).length;
        if (n) await expect(page.locator(`${id} dl`)).toContainText(`${party}${n}`);
      }
    }
    // Where seats lack a member record, the caption says so without calling them vacant.
    const captions = await page.locator("figcaption").allTextContents();
    for (const c of captions.filter((t) => /no member record/.test(t))) expect(c).toContain("doesn't mean the seat was vacant");
    await expectNoProblems(problems);
  });

  test("keyboard: one tab stop, arrows move, Enter selects, mode switch keeps the selection", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/legislature");
    const seats = visibleSeats(page, "#senate");
    await seats.first().focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(seats.nth(2)).toBeFocused();
    await expect(seats.nth(2)).toHaveAttribute("tabindex", "0");
    await expect(seats.nth(0)).toHaveAttribute("tabindex", "-1");
    await page.keyboard.press("Enter");
    await expect(seats.nth(2)).toHaveAttribute("aria-pressed", "true");
    const name = (await seats.nth(2).getAttribute("aria-label"))!.split(",")[0];
    const panel = page.locator("#senate [aria-live=polite]");
    await expect(panel).toContainText(name);
    await page.locator("#senate").getByRole("button", { name: "District", exact: true }).click();
    await expect(panel).toContainText(name);
    await expect(seats.nth(2)).toHaveAttribute("aria-pressed", "true");
    await seats.nth(2).focus();
    await page.keyboard.press("Escape");
    await expect(panel).toContainText("Select a seat");
  });

  test("mobile: compact grid, no overflow, details panel on tap", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/legislature");
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    const seat = visibleSeats(page, "#house").nth(5);
    const box = (await seat.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(24); // WCAG 2.5.8 target size
    await seat.click();
    const panel = page.locator("#house [aria-live=polite]");
    await expect(panel).toContainText("House of Representatives");
    await expect(panel).toBeInViewport();
  });

  test("a roll call draws exactly the journal's members, matching its totals", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/bills/89R/HB2#votes");
    const vote = page.locator('[id^="vote-house"]').first();
    await vote.locator("summary", { hasText: "Seat diagram" }).click();
    // The diagram draws once the disclosure opens; measure after it has.
    await expect(visibleSeats(page, `#${await vote.getAttribute("id")}`).first()).toBeVisible();
    const labels = await visibleSeats(page, `#${await vote.getAttribute("id")}`).evaluateAll((els) =>
      els.map((e) => e.getAttribute("aria-label") ?? ""),
    );
    const n = (s: string) => labels.filter((l) => l.endsWith(`: ${s}`)).length;
    const tally = vote.locator('[role="img"]').first();
    const text = (await tally.getAttribute("aria-label"))!;
    const num = (re: RegExp) => Number(re.exec(text)![1]);
    expect(n("Yea")).toBe(num(/(\d+) yeas/));
    expect(n("Nay")).toBe(num(/(\d+) nays/));
    expect(n("Present, not voting")).toBe(num(/(\d+) present, not voting/));
    expect(n("Absent") + n("Excused")).toBe(num(/(\d+) absent or excused/));
    expect(labels.length).toBe(n("Yea") + n("Nay") + n("Present, not voting") + n("Absent") + n("Excused") + n("Other"));
    // Party mode recolors the same seats; nothing is added or removed.
    await vote.getByRole("button", { name: "Party", exact: true }).click();
    await expect(visibleSeats(page, `#${await vote.getAttribute("id")}`)).toHaveCount(labels.length);
  });

  test("final passage shows the simple-majority line; other questions don't get one", async ({ page }) => {
    await page.goto("/bills/89R/HB2#votes");
    await page.getByRole("button", { name: /Show \d+ more record votes/ }).or(page.locator("summary", { hasText: /more record votes/ })).first().click();
    const passed = page.locator('[id^="vote-house"]').filter({ has: page.locator("p", { hasText: /^Passed/ }) }).first();
    const label = (await passed.locator('[role="img"]').first().getAttribute("aria-label"))!;
    const yeas = Number(/(\d+) yeas/.exec(label)![1]);
    const nays = Number(/(\d+) nays/.exec(label)![1]);
    expect(label).toContain(`${Math.floor((yeas + nays) / 2) + 1} yeas were needed (members voting)`);
    const tabled = page.locator('[id^="vote-house"]').filter({ hasText: "Amendment tabled" }).first();
    if (await tabled.count()) expect(await tabled.locator('[role="img"]').first().getAttribute("aria-label")).not.toContain("needed");
  });

  test("Help Mode explains the figures", async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: "ct_help", value: "on", url: baseURL! }]);
    await page.goto("/bills/89R/HB2#votes");
    for (const name of ["What was voted on", "Vote classifications", "Votes needed", "Did it carry?", "Reading the marks", "Votes and the bill's status"])
      await expect(page.getByRole("complementary", { name: `Help: ${name}` })).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Help: Votes and the bill's status" })).toContainText("Enacted — became law");
  });
});
