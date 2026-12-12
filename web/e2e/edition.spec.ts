import { expect, test, type Page, type Request } from "@playwright/test";
import { axeViolations } from "./helpers";
import { AREAS as AREA_DEFS } from "../src/lib/impact/areas";
import prefs from "../src/lib/impact/preferences.json";
import taxonomy from "../src/lib/impact/taxonomy.json";

// The front page's For you, in three stages of one experience (front-stage.tsx, discovery.tsx; the owner's choices,
// Dec 9, 2026): 1, the introduction alone, with one action; 2, in its place, five categories, all closed, each opened
// and closed only by the reader (opening one never closes another), and no bills; as soon as something is chosen,
// "View 12 relevant bills" (held at the bottom of the screen on phones), or a plain line when nothing analyzed
// matches; 3, from that action only, every category closed and one list of what everything chosen finds as the
// page's main content, under the categories (beside them from desktop up). Reopening a category returns to stage 2.
// The address is "/" for stage 1 and "/#your-edition" for the others. No jump to a section further down. Read-only
// against the public record: choices live in the browser, and the only data request (/api/edition) carries no
// parameters.
const KEY = "texcivic.edition.v2";
const RETIRED = "texcivic.edition.v1";

const AREAS = AREA_DEFS.map((a) => a.title);
const BROAD = AREA_DEFS.flatMap((a) => a.options);
const RENT = "I rent, or lack stable housing";
const CHILDREN = "I’m raising children or expecting";

/** Stages 2 and 3, where other pages' links land. */
const STAGES = "/#your-edition";
const discover = (page: Page) => page.locator("#your-edition");
const toggleOf = (page: Page, title: string) => discover(page).getByRole("button", { name: new RegExp(`^${title.replace("&", "\\&")}`) });
/** The choice boxes only, not "Remember on this device". */
const boxes = (page: Page) => discover(page).locator(".discover__options").getByRole("checkbox");
/** The bills on show: what everything chosen finds together. Absent while nothing is chosen. */
const results = (page: Page) => discover(page).locator("[data-results]");
const previews = (page: Page) => results(page).locator(".preview");
const countOf = async (page: Page) => Number((await results(page).locator("h3, h4").first().innerText()).replace(/\D/g, ""));

async function openArea(page: Page, title: string) {
  // From stage 3 the categories are out of sight: "Change what you chose" brings them back first.
  if ((await discover(page).getAttribute("data-stage")) === "bills") await changeChoices(page);
  const t = toggleOf(page, title);
  if ((await t.getAttribute("aria-expanded")) !== "true") await t.click();
  await expect(t).toHaveAttribute("aria-expanded", "true");
}

async function closeAll(page: Page) {
  for (const title of AREAS) {
    const t = toggleOf(page, title);
    if ((await t.getAttribute("aria-expanded")) === "true") await t.click();
  }
  await expect(discover(page).locator('.discover__toggle[aria-expanded="true"]')).toHaveCount(0);
}

/** The action of stage 2, "View 12 relevant bills". */
const action = (page: Page) => discover(page).getByRole("button", { name: /^View \d[\d,]* relevant bills?$/ });
/** Stage 3, by the action: every category closed and the bills in their place. */
async function viewBills(page: Page) {
  await action(page).click();
  await expect(discover(page)).toHaveAttribute("data-stage", "bills");
  // The move to stage 3 cross-fades; clicks reach the page once it ends.
  await page.waitForFunction(() => !document.documentElement.matches(":active-view-transition"));
}

/** Back from stage 3 to the categories. */
async function changeChoices(page: Page) {
  await results(page).getByRole("button", { name: "Change what you chose" }).click();
  await expect(discover(page)).toHaveAttribute("data-stage", "choose");
  await page.waitForFunction(() => !document.documentElement.matches(":active-view-transition"));
}

/** A circumstance's checkbox, its category opened first. */
async function choice(page: Page, label: string) {
  const area = AREA_DEFS.find((a) => a.options.some((o) => o.label === label));
  if (!area) throw new Error(`No circumstance named ${label}`);
  await openArea(page, area.title);
  return discover(page).getByRole("checkbox", { name: label, exact: true });
}

/** Every choice box, in open and closed categories alike (a role query skips the hidden ones). */
const allBoxes = (page: Page) => discover(page).locator(".discover__options input[type=checkbox]");

/** The choices are restored and the bills loaded. */
async function ready(page: Page) {
  await expect(allBoxes(page).first()).toBeAttached();
  await expect(discover(page)).toHaveAttribute("data-state", "ready");
}

test.describe("first visit", () => {
  for (const [width, height] of [[390, 844], [430, 932], [768, 1024], [1440, 900], [1920, 1080]] as const) {
    test(`at ${width}×${height} the first screen is the headline, one sentence and one action`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(/^Explore legislation relevant to your\slife\.$/);
      const cta = page.getByRole("link", { name: "Find bills for you" });
      await expect(cta).toBeInViewport({ ratio: 1 });
      await expect(page.locator(".front-intro__caption")).toBeInViewport();
      // Nothing competes with it: no category, circumstance, statistic or story in the first screen.
      await expect(page.locator("#your-edition-heading")).not.toBeInViewport();
      await expect(allBoxes(page).first()).not.toBeInViewport();
      await expect(page.locator("#texas")).not.toBeInViewport();
      await expect(page.getByText(/analyzed so\sfar/)).not.toBeInViewport();
      // At most one action in the introduction, besides pausing the animation; the privacy line is in the caption.
      await expect(page.locator(".front-intro").getByRole("link")).toHaveCount(1);
      await expect(page.locator(".front-intro__caption")).toContainText("Nothing you choose leaves this browser.");
      await expect(page.locator(".front-intro").getByText("Nothing you choose leaves this browser.")).toHaveCount(1);
    });
  }

  test("five categories, all closed, 32 circumstances, nothing chosen, no bills, nothing to submit", async ({ page }) => {
    await page.goto(STAGES);
    await ready(page);
    // In the introduction's place, which is gone.
    await expect(page.locator(".front-intro")).toBeHidden();
    await expect(page.locator("#your-edition-heading")).toBeInViewport();
    await expect(discover(page).locator(".discover__toggle")).toHaveCount(5);
    await expect(discover(page).locator(".discover__cat-title")).toHaveText(AREAS);
    // Every category is closed on arrival.
    await expect(discover(page).locator('.discover__toggle[aria-expanded="true"]')).toHaveCount(0);
    await expect(allBoxes(page).first()).toBeHidden();
    expect(BROAD).toHaveLength(32);
    for (const [i, a] of AREA_DEFS.entries()) {
      await openArea(page, a.title);
      for (const o of a.options) await expect(discover(page).getByRole("checkbox", { name: o.label, exact: true }), o.label).toBeVisible();
      // Opening a category never closes another.
      await expect(discover(page).locator('.discover__toggle[aria-expanded="true"]')).toHaveCount(i + 1);
    }
    await expect(boxes(page).and(page.locator(":checked"))).toHaveCount(0);
    await expect(page.getByLabel("Remember on this device")).not.toBeChecked();
    await expect(page.getByRole("button", { name: /Done|Save|Apply|Show results|View \d/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /relevant bills/ })).toHaveCount(0);
    await expect(page.locator("#new-proposals, #since-last-visit")).toHaveCount(0);
    // With nothing chosen, no bills: they appear only once something is chosen.
    await expect(results(page)).toHaveCount(0);
    await expect(discover(page).locator(".preview")).toHaveCount(0);
    // Coverage is one disclosure away, and stated once.
    await page.getByText("About these results").click();
    await expect(page.locator(".prefs__coverage")).toContainText(/[\d,]+ of [\d,]+ bills are analyzed so\sfar\./);
    await expect(page.getByText(/analyzed so\sfar/)).toHaveCount(1);
    await expect(page.locator("#texas article").first()).toBeVisible();
    await expect(page.locator("#taking-effect")).toContainText(/If passed|No new laws are set to take effect soon/);
  });

  test("choices made before this version, kept without asking, are removed and not restored", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: true })), RETIRED);
    await page.goto(STAGES);
    await ready(page);
    await expect(await choice(page, RENT)).not.toBeChecked();
    expect(await page.evaluate((k) => localStorage.getItem(k), RETIRED)).toBeNull();
  });
});

test.describe("discovery", () => {
  test("the action puts the five categories, closed, in the introduction's place, with focus on their heading; Back returns", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await ready(page);
    // Stage 1 is the introduction alone.
    await expect(discover(page)).toBeHidden();
    const cta = page.getByRole("link", { name: "Find bills for you" });
    await cta.click();
    await expect(page).toHaveURL(/\/#your-edition$/);
    await expect(page.locator(".front-intro")).toBeHidden();
    await expect(page.locator("#your-edition-heading")).toBeFocused();
    await expect(page.locator("#your-edition-heading")).toBeInViewport();
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await expect(discover(page).locator('.discover__toggle[aria-expanded="true"]')).toHaveCount(0);
    for (const t of AREAS) await expect(toggleOf(page, t)).toBeInViewport();
    // No bills and no empty results.
    await expect(results(page)).toHaveCount(0);
    await expect(discover(page)).toHaveAttribute("data-stage", "choose");
    await page.goBack();
    await expect(cta).toBeVisible();
    await expect(discover(page)).toBeHidden();
    await page.goForward();
    await expect(page.locator("#your-edition-heading")).toBeVisible();
  });

  test("with reduced motion, the action moves to the categories without animating", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await ready(page);
    await page.getByRole("link", { name: "Find bills for you" }).click();
    expect(await page.locator("#your-edition-heading").evaluate((el) => el.getBoundingClientRect().top < innerHeight)).toBe(true);
  });

  test("on a phone, a choice brings the counted action to the bottom of the screen; it puts the bills at the top", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await ready(page);
    await page.getByRole("link", { name: "Find bills for you" }).click();
    await expect(action(page)).toHaveCount(0);
    await openArea(page, AREAS[0]);
    const rent = discover(page).getByRole("checkbox", { name: RENT, exact: true });
    await expect(rent).toBeInViewport({ ratio: 1 });
    const y = await page.evaluate(() => scrollY);
    const at = (await rent.locator("xpath=..").boundingBox())!;
    await rent.check();
    // Still stage 2: the box and the page stay put, the category says what it holds, no bills, and the action says
    // how many it will show, in the screen.
    await expect(toggleOf(page, AREAS[0])).toContainText("1 chosen");
    await expect(results(page)).toHaveCount(0);
    expect(await page.evaluate(() => scrollY)).toBe(y);
    expect((await rent.locator("xpath=..").boundingBox())!.y).toBeCloseTo(at.y, 0);
    await expect(rent).toBeFocused();
    await expect(action(page)).toBeInViewport({ ratio: 1 });
    const n = Number((await action(page).innerText()).replace(/\D/g, ""));
    expect(n).toBeGreaterThan(0);
    await expect(page.locator("#your-edition [role=status][aria-live]")).toHaveText(new RegExp(`^${n} bills? match what you chose\\.$`));
    // Closing the category by hand is not the step: still stage 2.
    await toggleOf(page, AREAS[0]).click();
    await expect(results(page)).toHaveCount(0);
    await expect(action(page)).toBeVisible();
    // The action: every category closed, the bills at the top as the main content, focus on their heading.
    await openArea(page, AREAS[0]);
    await viewBills(page);
    await expect(discover(page).locator('.discover__toggle[aria-expanded="true"]')).toHaveCount(0);
    await expect(results(page).locator("h3")).toHaveText(`${n} ${n === 1 ? "bill" : "bills"}`);
    await expect(results(page).locator("h3")).toBeFocused();
    await expect(results(page).locator("h3")).toBeInViewport();
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await expect(results(page)).toContainText(`For: ${RENT}`);
    await expect(action(page)).toHaveCount(0);
    await expect(page.locator("#your-edition [role=status][aria-live]")).toHaveText(new RegExp(`^${n} bills? for what you chose\\.$`));
    // The bills alone: the page begins with their heading, the categories are out of sight, and Remember and the
    // privacy line follow the list.
    await expect(discover(page).locator(".discover__cat:visible")).toHaveCount(0);
    await expect(page.locator("#your-edition-heading")).not.toBeInViewport();
    const head = (await results(page).locator("h3").boundingBox())!;
    const bar = (await page.locator("header.masthead").boundingBox())!;
    expect(head.y - (bar.y + bar.height)).toBeLessThan(120);
    const list = (await results(page).boundingBox())!;
    const foot = (await discover(page).locator(".discover__foot").boundingBox())!;
    expect(foot.y).toBeGreaterThanOrEqual(list.y + list.height - 1);
    // "Change what you chose" returns to the categories, all closed, with the counted action; focus on their heading.
    await changeChoices(page);
    await expect(results(page)).toHaveCount(0);
    await expect(discover(page).locator(".discover__cat:visible")).toHaveCount(AREAS.length);
    await expect(discover(page).locator('.discover__toggle[aria-expanded="true"]')).toHaveCount(0);
    await expect(toggleOf(page, AREAS[0])).toContainText("1 chosen");
    await expect(page.locator("#your-edition-heading")).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await expect(action(page)).toHaveText(`View ${n} relevant ${n === 1 ? "bill" : "bills"}`);
  });

  for (const [width, height] of [[390, 664], [390, 844], [768, 1024]] as const) {
    test(`at ${width}×${height} the action is fixed to the bottom of the screen, whatever the scroll, until the bills or Clear all`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(STAGES);
      await ready(page);
      await (await choice(page, "I work, or I’m looking for work")).check();
      const inPlace = async (where: string) => {
        const box = (await action(page).boundingBox())!;
        expect(box.y + box.height, where).toBeLessThanOrEqual(height - 16);
        expect(box.y + box.height, where).toBeGreaterThanOrEqual(height - 16 - 1);
        expect(Math.round(box.width), where).toBe(width - 2 * (width < 768 ? 20 : 32));
        expect(await action(page).evaluate((el) => getComputedStyle(el.parentElement!).position), where).toBe("fixed");
      };
      await inPlace("top");
      // Through the open category, and on past it to the end of the page.
      await discover(page).locator(".discover__panel:not([hidden]) .discover__option").last().scrollIntoViewIfNeeded();
      await inPlace("end of the category");
      await openArea(page, "Home & family");
      await inPlace("with another category open");
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await inPlace("end of the page");
      // The page keeps room for it: the last of the page ends above it.
      const foot = await page.evaluate(() => document.querySelector("footer")!.getBoundingClientRect().bottom);
      expect(foot).toBeLessThanOrEqual((await action(page).boundingBox())!.y);
      // Dismissed only by the bills or by clearing every choice.
      await page.evaluate(() => scrollTo(0, 0));
      await page.getByRole("button", { name: /^Clear all/ }).click();
      await expect(action(page)).toHaveCount(0);
      expect(await page.evaluate(() => parseFloat(getComputedStyle(document.body).paddingBottom))).toBe(0);
      await (await choice(page, RENT)).check();
      await viewBills(page);
      await expect(action(page)).toHaveCount(0);
      expect(await page.evaluate(() => parseFloat(getComputedStyle(document.body).paddingBottom))).toBe(0);
    });
  }

  test("when the choices find nothing analyzed, a plain line says so, and no action is offered", async ({ page }) => {
    await page.route("**/api/edition", async (route) => {
      const r = await route.fetch();
      const j = await r.json();
      await route.fulfill({ response: r, json: { ...j, bills: [] } });
    });
    await page.goto(STAGES);
    await ready(page);
    await (await choice(page, RENT)).check();
    await expect(discover(page).locator(".discover__next")).toContainText("No analyzed bills match what you chose yet.");
    await expect(discover(page).locator(".discover__next").getByRole("link", { name: "Bills not yet analyzed" })).toBeVisible();
    await expect(action(page)).toHaveCount(0);
    await expect(discover(page).getByRole("button", { name: /^View/ })).toHaveCount(0);
    await expect(results(page)).toHaveCount(0);
  });

  test("changing the choices updates the bills at once, says what produced them, and announces it", async ({ page }) => {
    await page.goto(STAGES);
    await ready(page);
    await (await choice(page, RENT)).check();
    await expect(results(page)).toHaveCount(0);
    await viewBills(page);
    await expect(results(page).locator("h3")).toHaveText(/^\d[\d,]* bills?$/);
    const one = await countOf(page);
    await expect(page.locator("#your-edition [role=status]").last()).toHaveText(new RegExp(`^${one} bills? for what you chose\\.$`));
    // "Change what you chose" returns to stage 2: no bills, and the action counts the new choices at once.
    await (await choice(page, CHILDREN)).check();
    await expect(discover(page)).toHaveAttribute("data-stage", "choose");
    await expect(results(page)).toHaveCount(0);
    const count = async () => Number((await action(page).innerText()).replace(/\D/g, ""));
    await expect.poll(count).toBeGreaterThan(one);
    await viewBills(page);
    await expect.poll(() => countOf(page)).toBeGreaterThan(one);
    await expect(results(page)).toContainText(`For: ${RENT} · ${CHILDREN}`);
    await expect(page.locator("#your-edition [role=status]").last()).toContainText("for what you chose.");
    // Each bill says which circumstance put it there.
    for (const p of await previews(page).all()) await expect(p.locator(".preview__for")).toHaveText(/^As someone who (rents|is without stable housing|is raising children|is expecting or a new parent):$/);
    await (await choice(page, CHILDREN)).uncheck();
    await expect.poll(async () => Number((await action(page).innerText()).replace(/\D/g, ""))).toBe(one);
    // Unticking the last choice takes the action away too.
    await (await choice(page, RENT)).uncheck();
    await expect(action(page)).toHaveCount(0);
    await expect(results(page)).toHaveCount(0);
    await expect(page.locator("#your-edition [role=status]").last()).toHaveText("Nothing chosen. No bills shown.");
    await expect(discover(page)).toHaveAttribute("data-stage", "choose");
  });

  test("opening a category never closes another; choices persist when one closes; the bills are everything chosen", async ({ page }) => {
    await page.goto(STAGES);
    await ready(page);
    await (await choice(page, RENT)).check();
    await (await choice(page, "I have Medicare")).check();
    // Opening Health & wellbeing left Home & family open; both say what was chosen in them.
    await expect(toggleOf(page, "Home & family")).toHaveAttribute("aria-expanded", "true");
    await expect(toggleOf(page, "Home & family")).toContainText("1 chosen");
    await expect(toggleOf(page, "Health & wellbeing")).toContainText("1 chosen");
    // Stage 2, open or closed: no bills until the action.
    await expect(results(page)).toHaveCount(0);
    await closeAll(page);
    await expect(results(page)).toHaveCount(0);
    await viewBills(page);
    await expect(results(page)).toHaveAttribute("data-results", "all");
    await expect(results(page)).toContainText(`For: ${RENT} · I have Medicare`);
    // Back in stage 2, closed, each category still says what it holds; the others don't.
    await changeChoices(page);
    await expect(toggleOf(page, "Money & everyday life")).not.toContainText("chosen");
    await expect(toggleOf(page, "Home & family")).toContainText("1 chosen");
    await openArea(page, "Home & family");
    await expect(discover(page).getByRole("checkbox", { name: RENT, exact: true })).toBeChecked();
    await expect(page.getByRole("button", { name: "Clear all (2)" })).toBeVisible();
    await expect(action(page)).toBeVisible();
  });

  test("Show more reveals six more in place and moves focus to the first new bill", async ({ page }) => {
    await page.goto(STAGES);
    await ready(page);
    await (await choice(page, RENT)).check();
    await viewBills(page);
    await expect(previews(page)).toHaveCount(4);
    const y = await page.evaluate(() => scrollY);
    await results(page).getByRole("button", { name: /^Show 6 more/ }).click();
    await expect(previews(page)).toHaveCount(10);
    await expect(previews(page).nth(4).locator(".preview__link")).toBeFocused();
    // The list grew in place: the button's bills are still the ones on screen, with no jump elsewhere on the page.
    await expect(previews(page).nth(4)).toBeInViewport();
    expect(await page.evaluate(() => scrollY)).toBeGreaterThanOrEqual(y);
  });

  test("a preview is the bill's headline, one reason and its standing, and all of it opens the bill", async ({ page }) => {
    await page.goto(STAGES);
    await ready(page);
    await (await choice(page, RENT)).check();
    await viewBills(page);
    const p = previews(page).first();
    await expect(p.locator("h4")).not.toHaveText(/^Relating to/);
    await expect(p.locator(".preview__why")).toContainText(/^As someone who \w/);
    await expect(p.locator(".preview__status")).toHaveText(/^(HB|SB|HJR|SJR|HCR|SCR) \d+ · (Proposed, not law|Passed the Legislature, not law yet|Became law|Did not become law|Needs voter approval to take effect|Resolution adopted, not a law|Status not known)$/);
    await expect(p.getByRole("link")).toHaveCount(1);
    // A click on the reason, away from the headline, opens the bill too.
    const href = await p.locator(".preview__link").getAttribute("href");
    await p.scrollIntoViewIfNeeded();
    const status = (await p.locator(".preview__status").boundingBox())!;
    await page.mouse.click(status.x + 4, status.y + status.height / 2);
    await expect(page).toHaveURL(new RegExp(`${href}$`));
  });

  test("every preview ends in a cobalt \"View full bill →\" under its record; it opens that bill and is no second tab stop", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(STAGES);
    await ready(page);
    await (await choice(page, RENT)).check();
    await viewBills(page);
    const n = await previews(page).count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const p = previews(page).nth(i);
      const more = p.locator(".preview__more");
      await expect(more).toHaveText("View full bill →");
      expect(await p.locator(":scope > *").last().evaluate((el) => el.className)).toBe("preview__more");
      const [status, cta] = [(await p.locator(".preview__status").boundingBox())!, (await more.boundingBox())!];
      expect(cta.y).toBeGreaterThanOrEqual(status.y + status.height);
      await expect(p.locator("a")).toHaveCount(1);
    }
    const first = previews(page).first();
    const more = first.locator(".preview__more");
    await page.mouse.move(0, 0); // At rest, not under the pointer (where it darkens).
    const link = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--link").trim());
    const rgb = await page.evaluate((c) => { const e = document.createElement("i"); e.style.color = c; document.body.append(e); const v = getComputedStyle(e).color; e.remove(); return v; }, link);
    expect(await more.evaluate((e) => getComputedStyle(e).color)).toBe(rgb);
    // The whole preview is the touch target: well over 44px tall and the column's width.
    const box = (await first.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    const href = await first.locator(".preview__link").getAttribute("href");
    await more.scrollIntoViewIfNeeded();
    const m = (await more.boundingBox())!;
    await page.mouse.click(m.x + m.width / 2, m.y + m.height / 2);
    await expect(page).toHaveURL(new RegExp(`${href}$`));
  });

  test("from desktop up, previews side by side end on the same line", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(STAGES);
    await ready(page);
    await (await choice(page, RENT)).check();
    await viewBills(page);
    const [a, b] = [previews(page).nth(0).locator(".preview__more"), previews(page).nth(1).locator(".preview__more")];
    const [ya, yb] = [(await a.boundingBox())!.y, (await b.boundingBox())!.y];
    expect(Math.abs(ya - yb)).toBeLessThanOrEqual(1);
  });

  test("Back from a bill restores the stage, the choices, the bills shown, the place on the page and focus", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(STAGES);
    await ready(page);
    await (await choice(page, CHILDREN)).check();
    await viewBills(page);
    await results(page).getByRole("button", { name: /^Show 6 more/ }).click();
    const target = previews(page).nth(4);
    const bill = await target.getAttribute("data-bill");
    await target.scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => scrollY);
    // Opened from "View full bill →", which the preview's one link covers.
    const more = (await target.locator(".preview__more").boundingBox())!;
    await page.mouse.click(more.x + more.width / 2, more.y + more.height / 2);
    await expect(page).toHaveURL(/\/bills\//);
    await page.goBack();
    await expect(previews(page)).toHaveCount(10);
    await expect(page.locator(`[data-bill="${bill}"] .preview__link`)).toBeFocused();
    expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThanOrEqual(2);
    await expect(page).toHaveURL(/\/#your-edition$/);
    await expect(page.locator(".front-intro")).toBeHidden();
    await expect(discover(page)).toHaveAttribute("data-stage", "bills");
    await changeChoices(page);
    await expect(toggleOf(page, "Home & family")).toContainText("1 chosen");
    await expect(await choice(page, CHILDREN)).toBeChecked();
  });

  test("choosing updates the page without a reload, a form or a change of address, and nothing chosen is sent", async ({ page }) => {
    const requests: Request[] = [];
    page.on("request", (r) => requests.push(r));
    await page.goto(STAGES);
    await ready(page);
    const url = page.url();
    await (await choice(page, RENT)).check();
    await expect(page.getByRole("button", { name: "Clear all (1)" })).toBeVisible();
    await (await choice(page, CHILDREN)).check();
    await expect(page.getByRole("button", { name: "Clear all (2)" })).toBeVisible();
    expect(page.url()).toBe(url);
    expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
    expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toMatch(/renter|parent/);
    for (const r of requests) {
      expect(r.url(), r.url()).not.toMatch(/renter|parent|choices/);
      expect(r.postData() ?? "").not.toMatch(/renter|parent/);
      if (r.url().includes("/api/")) expect(new URL(r.url()).search).toBe("");
    }
    await page.reload();
    await ready(page);
    await expect(await choice(page, RENT)).not.toBeChecked();
  });

  test("ticking Remember keeps the choices on this device and restores them on the next visit", async ({ page }) => {
    await page.goto(STAGES);
    await ready(page);
    await (await choice(page, RENT)).check();
    await page.getByLabel("Remember on this device").check();
    const stored = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY))!);
    expect(stored.remember).toBe(true);
    expect([...stored.choices].sort()).toEqual(["renter", "unhoused"]);
    await page.reload();
    await ready(page);
    await viewBills(page);
    await expect(results(page)).toContainText(`For: ${RENT}`);
    await expect(await choice(page, RENT)).toBeChecked();
    await expect(page.getByLabel("Remember on this device")).toBeChecked();
  });

  test("overlapping choices list each bill once", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["homeowner", "older", "taxes"], remember: true })), KEY);
    await page.goto(STAGES);
    await ready(page);
    await viewBills(page);
    const more = results(page).getByRole("button", { name: /^Show 6 more/ });
    for (let i = 0; i < 4 && (await more.count()); i++) await more.click();
    const ids = await previews(page).evaluateAll((els) => els.map((e) => e.getAttribute("data-bill")));
    expect(ids.length).toBeGreaterThan(3);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("a returning visitor finds every category closed and marked, and the action counting its bills", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["healthcare.nurse"], remember: true })), KEY);
    await page.goto("/");
    await ready(page);
    await expect(results(page)).toBeHidden();
    await page.getByRole("link", { name: "Find bills for you" }).click();
    await expect(discover(page).locator('.discover__toggle[aria-expanded="true"]')).toHaveCount(0);
    await expect(toggleOf(page, "Work & business")).toContainText("1 chosen");
    await expect(results(page)).toHaveCount(0);
    await viewBills(page);
    await expect(results(page)).toContainText("For: I work in health care (nurse)");
    await expect(previews(page).first().locator(".preview__for")).toHaveText(/^As someone who (is a nurse|works in health care):$/);
    await expect(await choice(page, "I work in health care")).toBeChecked();
    await expect(discover(page).getByRole("checkbox", { name: "Nurse", exact: true })).toBeChecked();
  });

  test("every circumstance either finds bills with a reason and a standing, or says plainly nothing is analyzed yet", async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto(STAGES);
    await ready(page);
    for (const o of BROAD) {
      await (await choice(page, o.label)).check();
      const next = discover(page).locator(".discover__next");
      await expect(next, o.label).toContainText(/^View \d|^No analyzed bills match what you chose yet\./);
      if (await action(page).count()) await viewBills(page);
      const n = (await action(page).count()) || (await results(page).count()) ? await countOf(page) : 0;
      if (n === 0) {
        await expect(next, o.label).toContainText("No analyzed bills match what you chose yet.");
        await expect(next.getByRole("link", { name: "Bills not yet analyzed" })).toBeVisible();
      } else {
        await expect(results(page), o.label).toContainText(`For: ${o.label}`);
        await expect(previews(page), o.label).toHaveCount(Math.min(4, n));
        const first = previews(page).first();
        await expect(first.locator(".preview__for"), o.label).toHaveText(/^(I|I’m|My) /.test(o.label) ? /^As someone who / : /^On [a-z ]+:$/);
        await expect(first.locator(".preview__link"), o.label).toHaveAttribute("href", /^\/bills\/\w+\/\w+$/);
        await expect(first.locator(".preview__status"), o.label).toContainText(/ · /);
      }
      await page.getByRole("button", { name: /^Clear all/ }).click();
    }
  });

  test("possibly related bills are one disclosure away, apart from the matches, and never described as affecting anyone", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["driver"], remember: true })), KEY);
    await page.goto(STAGES);
    await ready(page);
    await viewBills(page);
    await page.getByText("About these results").click();
    await page.getByRole("button", { name: "Related bills not yet analyzed" }).click();
    const related = page.getByRole("region", { name: /Possibly related/ });
    await expect(related).toContainText("we can’t yet say whether or how they relate to you");
    const shown = await related.locator("li a").allInnerTexts();
    const matched = new Set((await previews(page).locator(".preview__status .text-ink").allInnerTexts()));
    for (const id of shown) expect(matched.has(id)).toBe(false);
  });
});

// The 23 categories of personal and professional life in the impact taxonomy. Each is reached through one or more
// choices; chosen together, a category must find at least three bills, each with its reason.
type Opt = { id: string; lens: string | null };
const categories = [
  ...taxonomy.lenses.circumstances.map((l) => ({ lens: l, ids: (prefs.facets as { options: Opt[] }[]).flatMap((f) => f.options).filter((o) => o.lens === l.id).map((o) => o.id) })),
  ...taxonomy.lenses.professions.map((l) => ({ lens: l, ids: (prefs.industries as Opt[]).filter((o) => o.lens === l.id).map((o) => o.id) })),
];

test("all 23 categories have a choice, and each finds at least three bills with a reason", async ({ page }) => {
  test.setTimeout(240_000);
  expect(categories).toHaveLength(23);
  for (const { lens, ids } of categories) {
    expect(ids.length, lens.label).toBeGreaterThan(0);
    await page.goto(STAGES);
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify({ choices: ids, remember: true })]);
    await page.reload();
    await ready(page);
    await viewBills(page);
    expect(await countOf(page), lens.label).toBeGreaterThanOrEqual(3);
    for (const p of (await previews(page).all()).slice(0, 3)) {
      await expect(p.locator(".preview__for"), lens.label).toHaveText(/^As someone who /);
      await expect(p.locator(".preview__link"), lens.label).toHaveAttribute("href", /^\/bills\//);
    }
  }
});

test.describe("returning visitor", () => {
  test("finds the choices ticked where they were left, and shows developments since the last visit", async ({ page }) => {
    await page.addInitScript(
      (k) => {
        if (!sessionStorage.getItem("seeded")) {
          localStorage.setItem(k, JSON.stringify({ choices: ["k12", "parent"], remember: true, lastVisit: "2026-11-01" }));
          sessionStorage.setItem("seeded", "1");
        }
      },
      KEY,
    );
    await page.goto(STAGES);
    await ready(page);
    // "Since your last visit" belongs to stage 3, with the bills.
    await expect(page.locator("#since-last-visit")).toBeHidden();
    await viewBills(page);
    await expect(page.locator("#since-last-visit")).toContainText("Nov 1, 2026");
    await expect(await choice(page, "My child is in K–12 school")).toBeChecked();
    await expect(await choice(page, CHILDREN)).toBeChecked();
    await expect(page.getByRole("button", { name: "Clear all (2)" })).toBeVisible();
    const stored = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY))!);
    expect(stored.lastVisit).not.toBe("2026-11-01");
    await page.reload();
    await ready(page);
    await viewBills(page);
    await expect(page.locator("#since-last-visit")).toContainText("Nov 1, 2026");
    await (await choice(page, CHILDREN)).uncheck();
    await expect(page.getByRole("button", { name: "Clear all (1)" })).toBeVisible();
    expect(JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY))!).choices).toEqual(["k12"]);
  });

  test("Clear all clears everything; unticking Remember keeps choices only in this page", async ({ page }) => {
    await page.addInitScript((k) => {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: true }));
        sessionStorage.setItem("seeded", "1");
      }
    }, KEY);
    await page.goto(STAGES);
    await ready(page);
    await expect(page.getByLabel("Remember on this device")).toBeChecked();
    await page.getByLabel("Remember on this device").uncheck();
    expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
    await expect(await choice(page, RENT)).toBeChecked();
    await page.getByRole("button", { name: /^Clear all/ }).click();
    await expect(allBoxes(page).and(page.locator(":checked"))).toHaveCount(0);
    await expect(results(page)).toHaveCount(0);
    expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
  });

  test("a stale or tampered stored value can't select anything unknown, and isn't restored unless remembered", async ({ page }) => {
    await page.addInitScript((k) => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem(k, JSON.stringify({ choices: ["renter", "<script>", 7], remember: true }));
    }, KEY);
    await page.goto(STAGES);
    await ready(page);
    await expect(await choice(page, RENT)).toBeChecked();
    await expect(page.getByRole("button", { name: "Clear all (1)" })).toBeVisible();
    await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: "x" })), KEY);
    await page.reload();
    await ready(page);
    await expect(await choice(page, RENT)).not.toBeChecked();
  });
});

test.describe("Identity & community", () => {
  const RACE = "Race and ethnicity";
  const RELIGION = "Religion or belief";
  const NOT_SAY = "Prefer not to say";

  test("is last, beneath Work & business; names characteristics, never asks which is yours, and offers Prefer not to say", async ({ page }) => {
    await page.goto(STAGES);
    await ready(page);
    await expect(discover(page).locator(".discover__cat-title").last()).toHaveText("Identity & community");
    await openArea(page, "Identity & community");
    const panel = discover(page).locator(".discover__panel").last();
    const labels = await panel.locator(".discover__options label").allInnerTexts();
    expect(labels.map((l) => l.trim())).toEqual([RACE, "Sex", "Gender identity", RELIGION, NOT_SAY]);
    await expect(panel.locator(".discover__note")).toContainText("We don’t ask which is yours");
    // Nothing is chosen until the reader ticks it; no option is preselected or inferred.
    await expect(panel.locator("input:checked")).toHaveCount(0);
    // Its own consent appears only once the reader asks to be remembered, and is off.
    await expect(page.getByLabel("Remember these too")).toHaveCount(0);
  });

  test("matches only bills whose reviewed summary classifies an impact on that group, counted once, led by \"On …\"", async ({ page }) => {
    await page.goto(STAGES);
    await ready(page);
    await (await choice(page, RELIGION)).check();
    await expect(action(page)).toBeVisible();
    const religion = Number((await action(page).innerText()).replace(/\D/g, ""));
    expect(religion).toBeGreaterThanOrEqual(3);
    await (await choice(page, RACE)).check();
    const both = Number((await action(page).innerText()).replace(/\D/g, ""));
    // HB 1208 is classified for both: the union counts it once.
    expect(both).toBeGreaterThan(religion);
    await viewBills(page);
    expect(await countOf(page)).toBe(both);
    const more = results(page).getByRole("button", { name: /^Show \d+ more/ });
    for (let i = 0; i < 4 && (await more.count()); i++) await more.click();
    const ids = await previews(page).evaluateAll((els) => els.map((e) => e.getAttribute("data-bill")));
    expect(ids).toHaveLength(both);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of await previews(page).all()) {
      await expect(p.locator(".preview__for")).toHaveText(/^On (religion or belief|race and ethnicity):$/);
      await expect(p.locator(".preview__for")).not.toContainText("As someone who");
    }
  });

  test("Prefer not to say chooses nothing and clears the category's choices; choosing again unticks it", async ({ page }) => {
    await page.goto(STAGES);
    await ready(page);
    await (await choice(page, RENT)).check();
    await (await choice(page, RELIGION)).check();
    await expect(page.getByRole("button", { name: "Clear all (2)" })).toBeVisible();
    const notSay = discover(page).getByRole("checkbox", { name: NOT_SAY, exact: true });
    await notSay.check();
    await expect(discover(page).getByRole("checkbox", { name: RELIGION, exact: true })).not.toBeChecked();
    await expect(page.getByRole("button", { name: "Clear all (1)" })).toBeVisible();
    await expect(toggleOf(page, "Identity & community")).not.toContainText("chosen");
    await discover(page).getByRole("checkbox", { name: RACE, exact: true }).check();
    await expect(notSay).not.toBeChecked();
  });

  test("identity choices stay off the device unless Remember these too is ticked, and are never sent", async ({ page }) => {
    const requests: Request[] = [];
    page.on("request", (r) => requests.push(r));
    await page.goto(STAGES);
    await ready(page);
    await (await choice(page, RENT)).check();
    await (await choice(page, RELIGION)).check();
    // Not remembered: nothing stored at all.
    expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
    await page.getByLabel("Remember on this device").check();
    const too = page.getByLabel("Remember these too");
    await expect(too).not.toBeChecked();
    // Remembered, identity not: the identity choice is left out of storage but stays chosen on the page.
    let stored = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY))!);
    expect(stored.choices).not.toContain("religion");
    expect(stored.rememberIdentity).toBe(false);
    await expect(discover(page).getByRole("checkbox", { name: RELIGION, exact: true })).toBeChecked();
    await page.reload();
    await ready(page);
    await expect(await choice(page, RENT)).toBeChecked();
    await expect(await choice(page, RELIGION)).not.toBeChecked();
    // With its own consent, it is kept and restored.
    await (await choice(page, RELIGION)).check();
    await page.getByLabel("Remember these too").check();
    stored = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY))!);
    expect(stored.choices).toContain("religion");
    await page.reload();
    await ready(page);
    await expect(await choice(page, RELIGION)).toBeChecked();
    // Turning Remember off removes everything, identity included.
    await page.getByLabel("Remember on this device").uncheck();
    expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
    expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toMatch(/religion|race_ethnicity/);
    for (const r of requests) {
      expect(r.url(), r.url()).not.toMatch(/religion|race|gender|identity/i);
      expect(r.postData() ?? "").not.toMatch(/religion|race_ethnicity|gender_identity/);
    }
  });
});

test("loading and network failure: a status line, then an error with Try again; the choices stay; the retry succeeds", async ({ page }) => {
  let fail = true;
  await page.route("**/api/edition", (route) => (fail ? route.abort() : route.continue()));
  await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: true })), KEY);
  await page.goto(STAGES);
  // In stage 2 the error takes the action's place; nothing misleading is offered.
  await expect(discover(page).getByRole("alert")).toContainText("The bills couldn’t be loaded. Your choices are still here.");
  await expect(action(page)).toHaveCount(0);
  await expect(await choice(page, RENT)).toBeChecked();
  await expect(page.locator("#texas article").first()).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await viewBills(page);
  await expect(previews(page).first()).toBeVisible();
});

test("keyboard: a category is a button, Tab moves from box to box, Space ticks, and nothing moves", async ({ page }) => {
  await page.goto(STAGES);
  await ready(page);
  await toggleOf(page, "Home & family").focus();
  await page.keyboard.press("Enter");
  await expect(toggleOf(page, "Home & family")).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Enter");
  await expect(toggleOf(page, "Home & family")).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Enter");
  await expect(toggleOf(page, "Home & family")).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Tab");
  const rent = discover(page).getByRole("checkbox", { name: RENT, exact: true });
  await expect(rent).toBeFocused();
  const before = await page.evaluate(() => scrollY);
  const box = (await rent.locator("xpath=..").boundingBox())!;
  await page.keyboard.press("Space");
  await expect(rent).toBeChecked();
  await expect(rent).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(before);
  expect((await rent.locator("xpath=..").boundingBox())!.y).toBeCloseTo(box.y, 0);
  await page.keyboard.press("Tab");
  const own = discover(page).getByRole("checkbox", { name: "I own a home", exact: true });
  await expect(own).toBeFocused();
  expect(await own.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
});

test("a chosen circumstance is marked by its tick, a fill and its weight, not colour alone", async ({ page }) => {
  await page.goto(STAGES);
  await ready(page);
  const label = (await choice(page, RENT)).locator("xpath=..");
  const other = discover(page).getByRole("checkbox", { name: "I own a home", exact: true }).locator("xpath=..");
  await (await choice(page, RENT)).check();
  const style = (el: typeof label) => el.evaluate((e) => [getComputedStyle(e).fontWeight, getComputedStyle(e).backgroundColor]);
  const [w1, bg1] = await style(label);
  const [w2, bg2] = await style(other);
  expect(Number(w1)).toBeGreaterThan(Number(w2));
  expect(bg1).not.toBe(bg2);
  // Its category says so too, by a count and its title's weight: a filled count from tablets, plain cobalt text on
  // phones (no chips there).
  const title = (t: string) => toggleOf(page, t).locator(".discover__cat-title").evaluate((e) => Number(getComputedStyle(e).fontWeight));
  expect(await title("Home & family")).toBeGreaterThan(await title("Health & wellbeing"));
  const count = toggleOf(page, "Home & family").locator(".discover__count");
  await expect(count).toHaveText("1 chosen");
  const bg = await count.evaluate((e) => getComputedStyle(e).backgroundColor);
  if (page.viewportSize()!.width < 768) expect(bg).toBe("rgba(0, 0, 0, 0)");
  else expect(bg).not.toBe(await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
});

test("an open category's header stays under the masthead while its circumstances scroll", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto(STAGES);
  await ready(page);
  await openArea(page, "Work & business");
  await discover(page).locator(".discover__panel:not([hidden]) .discover__option").last().scrollIntoViewIfNeeded();
  const head = (await toggleOf(page, "Work & business").boundingBox())!;
  const mast = (await page.locator(".masthead").boundingBox())!;
  expect(Math.abs(head.y - (mast.y + mast.height))).toBeLessThanOrEqual(2);
  await toggleOf(page, "Work & business").click();
  await expect(toggleOf(page, "Work & business")).toHaveAttribute("aria-expanded", "false");
});

test.describe("layout", () => {
  for (const [width, height] of [[1024, 768], [1440, 900], [1920, 1080], [3440, 1440]] as const) {
    test(`at ${width}×${height} stage 3 is the bills alone, across the page, two to a row`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: true })), KEY);
      await page.goto(STAGES);
      await ready(page);
      await viewBills(page);
      await expect(previews(page).nth(1)).toBeVisible();
      await expect(discover(page).locator(".discover__cat:visible")).toHaveCount(0);
      const list = (await results(page).boundingBox())!;
      const texas = (await page.locator("#texas-heading").boundingBox())!;
      expect(Math.round(list.x)).toBe(Math.round(texas.x));
      const [a, b] = [(await previews(page).nth(0).boundingBox())!, (await previews(page).nth(1).boundingBox())!];
      expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(1);
      expect(b.x).toBeGreaterThan(a.x + a.width);
      await expect(results(page).locator("h3")).toBeInViewport();
      await expect(results(page).getByRole("button", { name: "Change what you chose" })).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  for (const [width, height] of [[1024, 768], [1440, 900], [3440, 1440]] as const) {
    test(`at ${width}×${height} the categories alone, before any bills, are one column centred in the page`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(STAGES);
      await ready(page);
      const box = (await discover(page).boundingBox())!;
      expect(Math.abs(box.x - (width - box.x - box.width))).toBeLessThanOrEqual(2);
      expect(box.width).toBeLessThanOrEqual(756);
      const head = (await discover(page).locator(".discover__cat-head").first().boundingBox())!;
      expect(Math.round(head.width)).toBe(Math.round(box.width));
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  for (const [width, height] of [[1024, 768], [1440, 900], [3440, 1440]] as const) {
    test(`at ${width}×${height} the action sits under the categories, in their column, at its own width`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(STAGES);
      await ready(page);
      await (await choice(page, "I have Medicare")).check();
      await closeAll(page);
      await expect(action(page)).toBeInViewport({ ratio: 1 });
      const box = (await action(page).boundingBox())!;
      const col = (await discover(page).locator(".discover__body").boundingBox())!;
      const last = (await toggleOf(page, AREAS[3]).boundingBox())!;
      expect(box.y).toBeGreaterThan(last.y + last.height);
      expect(Math.abs(box.x - col.x)).toBeLessThanOrEqual(1);
      expect(box.width).toBeLessThan(col.width / 2);
      // With a long category open, it is held at the bottom of the screen instead of passing the fold.
      await openArea(page, "Work & business");
      await expect(action(page)).toBeInViewport({ ratio: 1 });
    });
  }

  test("on a phone every circumstance is a full-width row at least 44px tall, with no box around it", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(STAGES);
    await ready(page);
    await openArea(page, AREAS[0]);
    const rows = discover(page).locator(".discover__panel:not([hidden]) .discover__options > ul > li > label.discover__option");
    const sizes = await rows.evaluateAll((els) => els.map((e) => [Math.round(e.getBoundingClientRect().width), e.getBoundingClientRect().height]));
    expect(new Set(sizes.map((s) => s[0])).size).toBe(1);
    for (const [, h] of sizes) expect(h).toBeGreaterThanOrEqual(44);
    for (const t of await discover(page).locator(".discover__toggle").all()) expect((await t.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await rows.first().evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("0px");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test("a field's jobs and the regions appear under their ticked circumstance, not in a second accordion", async ({ page }) => {
    await page.goto(STAGES);
    await ready(page);
    await expect(discover(page).locator(".discover__panel details")).toHaveCount(0);
    const field = await choice(page, "I work in health care");
    await expect(discover(page).getByRole("checkbox", { name: "Nurse", exact: true })).toHaveCount(0);
    await field.check();
    await expect(discover(page).getByRole("group", { name: "Narrow to your job (optional)" })).toBeVisible();
    const nurse = discover(page).getByRole("checkbox", { name: "Nurse", exact: true });
    await nurse.check();
    await expect(toggleOf(page, "Work & business")).toContainText("1 chosen");
    await expect(field).toBeChecked();
    await field.uncheck();
    await expect(nurse).toHaveCount(0);
    await expect(boxes(page).and(page.locator(":checked"))).toHaveCount(0);
  });
});

test.describe("status accuracy", () => {
  test("proposals are never presented as law", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["homeowner", "k12", "small_business"], remember: true })), KEY);
    await page.goto(STAGES);
    await ready(page);
    await viewBills(page);
    const more = results(page).getByRole("button", { name: /^Show 6 more/ });
    for (let i = 0; i < 3 && (await more.count()); i++) await more.click();
    const lines = await previews(page).locator(".preview__status").allInnerTexts();
    expect(lines.length).toBeGreaterThan(3);
    for (const text of lines) expect(text).not.toMatch(/·\s*Law$/);
    // The story cards keep their dates' conditions.
    for (const text of await page.locator("article .story__status").allInnerTexts()) {
      if (/Would take effect/.test(text)) expect(text).toMatch(/if passed/);
      if (/Would go to voters/.test(text)) expect(text).toMatch(/if the Legislature passes it/);
    }
  });
});

for (const width of [390, 768, 1440, 2560, 3440]) {
  test(`For you at ${width}px: no overflow, no axe violations`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter", "healthcare"], remember: true })), KEY);
    await page.goto(STAGES);
    await ready(page);
    // Stage 2 with a category open and the action, then stage 3.
    await openArea(page, "Health & wellbeing");
    await expect(action(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await axeViolations(page)).toEqual([]);
    await viewBills(page);
    await expect(previews(page).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await axeViolations(page)).toEqual([]);
  });
}
