import { expect, test, type Page, type Request } from "@playwright/test";
import { axeViolations } from "./helpers";
import { AREAS as AREA_DEFS } from "../src/lib/impact/areas";
import prefs from "../src/lib/impact/preferences.json";
import taxonomy from "../src/lib/impact/taxonomy.json";

// The reader's own edition on the front page. Read-only against the public record: choices live in the browser,
// and the only data request (/api/edition) carries no parameters.
const KEY = "texcivic.edition.v2";
const RETIRED = "texcivic.edition.v1";

// The choices: a sidebar of four areas, "Home & family", "Health & wellbeing", "Money & everyday life" and "Work &
// business", each a disclosure of six to eight broad choices (the first open on arrival), with a field's jobs or the
// regions as a smaller disclosure under their choice. No tabs, tray or submit; the bills beside them change as you
// tick. Nothing is ticked on arrival, and choices are kept only if "Remember on this device" is ticked. What is
// stored is always the granular options a broad choice stands for (lib/impact/areas.ts).
const AREAS = AREA_DEFS.map((a) => a.title);
const BROAD = AREA_DEFS.flatMap((a) => a.options);
const WORK_IDS = new Set((prefs.industries as { id: string; occupations?: { id: string }[] }[]).flatMap((i) => [i.id, ...(i.occupations ?? []).map((o) => o.id)]));
const chooser = (page: Page) => page.locator("#edition-chooser");
const areaOf = (page: Page, title: string) => chooser(page).locator(".prefs__area").filter({ has: page.locator(".prefs__title", { hasText: title }) });
/** The choice boxes only, not "Remember on this device". */
const boxes = (page: Page) => chooser(page).locator(".prefs__area").getByRole("checkbox");
const RENT = "Renting, or without stable housing";

/** Open an area's disclosure, if it is closed. */
async function openArea(page: Page, title: string) {
  const d = areaOf(page, title);
  if (!(await d.evaluate((el) => (el as HTMLDetailsElement).open))) await d.locator("summary.prefs__summary").click();
  await expect(d).toHaveAttribute("open", "");
}

/** A broad choice's checkbox, its area opened first. */
async function choice(page: Page, label: string) {
  const area = AREA_DEFS.find((a) => a.options.some((o) => o.label === label));
  if (!area) throw new Error(`No choice named ${label}`);
  await openArea(page, area.title);
  return chooser(page).getByRole("checkbox", { name: label, exact: true });
}

/** A refinement's checkbox (a job, a region), its area and disclosure opened first. */
async function refinement(page: Page, label: string) {
  const o = BROAD.find((x) => x.refinements.some((r) => r.label === label));
  const area = AREA_DEFS.find((a) => a.options.includes(o!));
  if (!o || !area) throw new Error(`No refinement named ${label}`);
  await openArea(page, area.title);
  const refine = areaOf(page, area.title).locator(".prefs__refine").filter({ has: page.getByText(`in ${o.label.toLowerCase()}`) });
  if (!(await refine.evaluate((el) => (el as HTMLDetailsElement).open))) await refine.locator("summary").click();
  return refine.getByRole("checkbox", { name: label, exact: true });
}

const lede = (page: Page) => page.locator("#your-edition-lede");
const EMPTY_LEDE = "Choose what applies to you. The bills relevant to you appear as you go.";

async function ready(page: Page) {
  await expect(chooser(page).getByRole("checkbox").first()).toBeAttached();
}

test.describe("first visit", () => {
  test("shows Texas bills at once beside four areas of broad choices, with nothing chosen", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("What bills in the Texas Legislature could mean for you");
    await expect(page.locator("#texas article").first()).toBeVisible();
    await expect(page.locator("#your-edition-heading")).toHaveText("For you");
    await expect(lede(page)).toHaveText(EMPTY_LEDE);
    // Four areas, each a disclosure of six to eight broad choices; the first is open on arrival.
    await expect(chooser(page).locator(".prefs__area")).toHaveCount(4);
    await expect(chooser(page).locator(".prefs__title")).toHaveText(AREAS);
    await expect(chooser(page).locator(".prefs__area[open]")).toHaveCount(1);
    await expect(areaOf(page, AREAS[0])).toHaveAttribute("open", "");
    for (const a of AREA_DEFS) {
      const n = await areaOf(page, a.title).locator(".prefs__panel > .prefs__options > li > label.prefs__option").count();
      expect(n, a.title).toBe(a.options.length);
      expect(n, a.title).toBeGreaterThanOrEqual(6);
      expect(n, a.title).toBeLessThanOrEqual(8);
    }
    // The open area's choices are in plain sight, each a checkbox and its words.
    for (const o of AREA_DEFS[0].options) await expect(chooser(page).getByRole("checkbox", { name: o.label, exact: true })).toBeVisible();
    // Nothing is ticked or remembered, and there is nothing to submit.
    await expect(boxes(page).and(page.locator(":checked"))).toHaveCount(0);
    await expect(page.getByLabel("Remember on this device")).not.toBeChecked();
    await expect(chooser(page).getByRole("tab")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Done|Save|Apply|Show results|Change your interests/ })).toHaveCount(0);
    await expect(page.locator("#your-life, #your-work, #new-proposals, #since-last-visit")).toHaveCount(0);
    // Texas legislation is in the reading area from the start, ready to be explored.
    await expect(page.locator("#for-you-results #texas")).toHaveCount(1);
    // The page's one statement of coverage is under the choices, and nowhere else on the page.
    await expect(page.locator(".prefs__coverage")).toContainText(/So far we’ve analyzed [\d,]+ of the [\d,]+ bills on this site/);
    await expect(page.getByText(/analyzed so far|we’ve analyzed \d+ of/)).toHaveCount(1);
    // Laws taking effect: dates from the official record only; proposals' dates are marked "if passed".
    await expect(page.locator("#taking-effect")).toContainText(/If passed|No new laws are set to take effect soon/);
  });

  test("choices made before this version, kept without asking, are removed and not restored", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: true })), RETIRED);
    await page.goto("/");
    await expect(boxes(page).first()).toBeAttached();
    await expect(await choice(page, RENT)).not.toBeChecked();
    expect(await page.evaluate((k) => localStorage.getItem(k), RETIRED)).toBeNull();
  });
});

test.describe("personalization", () => {
  test("the count is a link to the bills: it follows the choices, never moves the page itself, and takes you there", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await ready(page);
    const cta = lede(page).getByRole("link");
    await expect(cta).toHaveCount(0);
    const rent = await choice(page, RENT);
    const medicare = await choice(page, "Medicare");
    // Bring both choices into view first, so Playwright never has to scroll to reach one: any movement is the page's.
    await medicare.scrollIntoViewIfNeeded();
    await expect(rent).toBeInViewport({ ratio: 1 });
    await expect(medicare).toBeInViewport({ ratio: 1 });
    const y = await page.evaluate(() => scrollY);
    await rent.check();
    await expect(cta).toHaveText(/^View \d[\d,]* relevant bills? ↓$/);
    const count = async () => Number((await cta.innerText()).replace(/\D/g, ""));
    const one = await count();
    // Ticking never scrolls the page.
    expect(await page.evaluate(() => scrollY)).toBe(y);
    await medicare.check();
    await expect.poll(count).toBeGreaterThanOrEqual(one);
    expect(await page.evaluate(() => scrollY)).toBe(y);
    // The arrow is decoration: the link's name is the words.
    await expect(page.getByRole("link", { name: /^View \d[\d,]* relevant bills$/ })).toBeVisible();
    // By keyboard: Enter scrolls to the first section of results and moves focus there.
    await cta.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#your-life-heading")).toBeInViewport();
    await expect(page.locator("#your-life-heading")).toBeFocused();
    expect(page.url()).not.toContain("#");
  });

  test("with reduced motion, the link jumps to the bills without animating", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await ready(page);
    await (await choice(page, RENT)).check();
    const cta = lede(page).getByRole("link");
    await expect(cta).toBeVisible();
    await cta.click();
    // No smooth scroll: the heading is in view straight away.
    expect(await page.locator("#your-life-heading").evaluate((el) => el.getBoundingClientRect().top < innerHeight)).toBe(true);
  });

  test("choosing updates the page without a reload, a form or a change of address", async ({ page }) => {
    const requests: Request[] = [];
    page.on("request", (r) => requests.push(r));
    await page.goto("/");
    await ready(page);
    const url = page.url();
    await (await choice(page, RENT)).check();
    await expect(lede(page).getByRole("link")).toHaveText(/^View \d[\d,]* relevant bills? ↓$/);
    await expect(page.locator("#your-life")).toBeVisible();
    // The ticked box is the record of the choice; Clear all counts them.
    await expect(page.getByRole("button", { name: "Clear all (1)" })).toBeVisible();
    await (await choice(page, "Raising children or expecting")).check();
    await expect(page.getByRole("button", { name: "Clear all (2)" })).toBeVisible();
    expect(page.url()).toBe(url);
    // Not remembered unless asked: nothing is kept on the device, and a reload starts with nothing ticked.
    expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
    // Privacy: no request says what was chosen.
    for (const r of requests) {
      expect(r.url(), r.url()).not.toMatch(/renter|parent|choices/);
      expect(r.postData() ?? "").not.toMatch(/renter|parent/);
      if (r.url().includes("/api/")) expect(new URL(r.url()).search).toBe("");
    }
    await page.reload();
    await expect(boxes(page).first()).toBeAttached();
    await expect(await choice(page, RENT)).not.toBeChecked();
  });

  test("ticking Remember keeps the choices on this device and restores them on the next visit", async ({ page }) => {
    await page.goto("/");
    await ready(page);
    await (await choice(page, RENT)).check();
    await page.getByLabel("Remember on this device").check();
    // A broad choice is stored as the granular options it stands for.
    const stored = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY))!);
    expect(stored.remember).toBe(true);
    expect([...stored.choices].sort()).toEqual(["renter", "unhoused"]);
    await page.reload();
    await expect(await choice(page, RENT)).toBeChecked();
    await expect(page.getByLabel("Remember on this device")).toBeChecked();
    await expect(page.locator("#your-life")).toBeVisible();
  });

  test("overlapping choices list each bill once, with every reason", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["homeowner", "older", "taxes"], remember: true })), KEY);
    await page.goto("/");
    await expect(page.locator("#your-life article").first()).toBeVisible();
    const more = page.locator("#your-life").getByRole("button", { name: /^Show \d+ more$/ });
    if (await more.count()) await more.click();
    const ids = await page.locator("#your-life article").evaluateAll((els) => els.map((e) => e.getAttribute("aria-labelledby")));
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("an occupation inherits its field, and the page says which group the bill named", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["healthcare.nurse"], remember: true })), KEY);
    await page.goto("/");
    const work = page.locator("#your-work");
    await expect(work.locator("article").first()).toBeVisible();
    await expect(work.locator(".why-for-you").first()).toContainText("What this means for you");
    // The job's box is ticked, in its field's disclosure in Work & business, and the closed area says so.
    await expect(areaOf(page, "Work & business").locator(".prefs__summary .prefs__count")).toHaveText("1 chosen");
    await expect(await refinement(page, "Nurse")).toBeChecked();
    await expect(chooser(page).getByRole("checkbox", { name: "Health care", exact: true })).not.toBeChecked();
    await expect(boxes(page).and(page.locator(":checked"))).toHaveCount(1);
  });

  test("every broad choice either shows cited stories or says plainly that nothing is analyzed yet", async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto("/");
    await ready(page);
    const all = BROAD.map((o) => ({ name: o.label, section: o.ids.some((id) => WORK_IDS.has(id)) ? "#your-work" : "#your-life" }));
    expect(all.length).toBeGreaterThanOrEqual(24);
    for (const { name, section } of all) {
      await (await choice(page, name)).check();
      await expect(page.locator(section), name).toBeVisible();
      const heading = await page.locator(`${section}-heading`).innerText();
      const n = Number(heading.match(/(\d+)\s*bills?$/)?.[1] ?? 0);
      if (n === 0) {
        // Never "nothing affects you": the page says the analysis isn't done, and points to the public edition.
        await expect(page.locator(section), name).toContainText("We’re still analyzing legislation relevant to your circumstances.");
        await expect(page.locator(`${section} a[href="#texas"]`), name).toBeVisible();
      } else {
        // The count in the heading is exactly the number of stories the section can show.
        const more = page.locator(section).getByRole("button", { name: /^Show \d+ more$/ });
        if (await more.count()) await more.click();
        await expect(page.locator(`${section} article`), name).toHaveCount(n);
        const first = page.locator(`${section} article`).first();
        await expect(first.locator(".why-for-you"), name).toBeVisible();
        await expect(first, name).toContainText("Who it’s relevant to");
        await expect(first.locator('a[rel="external"]').first(), name).toHaveAttribute("href", /capitol\.texas\.gov|^https?:/);
        if (n < 3) await expect(page.locator(`${section} a[href="#texas"]`), name).toBeVisible();
      }
      // The public edition stays on the page whatever is chosen.
      await expect(page.locator("#texas article").first(), name).toBeVisible();
      await page.getByRole("button", { name: "Clear all" }).click();
    }
  });

  test("possibly related bills are listed apart from the edition and never described as affecting anyone", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["driver"], remember: true })), KEY);
    await page.goto("/");
    await page.getByRole("button", { name: "Related bills not yet analyzed" }).click();
    const related = page.getByRole("region", { name: /Possibly related/ });
    await expect(related).toContainText("we can’t yet say whether or how they relate to you");
    await expect(related.locator("article")).toHaveCount(0);
    const shown = await related.locator("li a").allInnerTexts();
    const edition = new Set(await page.locator("#your-life article .story__status .story__id").allInnerTexts());
    for (const id of shown) expect(edition.has(id)).toBe(false);
  });
});

// The 23 categories of personal and professional life in the impact taxonomy. Each is reached through one or more
// choices; chosen together, a category must show at least three bills, each with its evidence.
type Opt = { id: string; lens: string | null };
const categories = [
  ...taxonomy.lenses.circumstances.map((l) => ({ kind: "life", lens: l, ids: (prefs.facets as { options: Opt[] }[]).flatMap((f) => f.options).filter((o) => o.lens === l.id).map((o) => o.id) })),
  ...taxonomy.lenses.professions.map((l) => ({ kind: "work", lens: l, ids: (prefs.industries as Opt[]).filter((o) => o.lens === l.id).map((o) => o.id) })),
];

test("all 23 categories have a choice, and each shows at least three bills with who and how", async ({ page }) => {
  test.setTimeout(240_000);
  expect(categories).toHaveLength(23);
  for (const { kind, lens, ids } of categories) {
    expect(ids.length, lens.label).toBeGreaterThan(0);
    await page.goto("/");
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify({ choices: ids, remember: true })]);
    await page.reload();
    const section = kind === "life" ? "#your-life" : "#your-work";
    await expect(page.locator(`${section} article`).first(), lens.label).toBeVisible();
    const more = page.locator(section).getByRole("button", { name: /^Show \d+ more$/ });
    if (await more.count()) await more.click();
    const stories = page.locator(`${section} article`);
    expect(await stories.count(), lens.label).toBeGreaterThanOrEqual(3);
    for (const story of (await stories.all()).slice(0, 3)) {
      await expect(story.locator(".why-for-you").first(), lens.label).toBeVisible();
      await expect(story, lens.label).toContainText("Who it’s relevant to");
      await expect(story.locator('a[rel="external"]').first(), lens.label).toHaveAttribute("href", /^https?:/);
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
    await page.goto("/");
    // Remembered choices are ticked where they were left; the options stay open, with nothing folded away.
    await expect(await choice(page, "A child in K–12 school")).toBeChecked();
    await expect(await choice(page, "Raising children or expecting")).toBeChecked();
    await expect(chooser(page)).toBeVisible();
    await expect(page.getByRole("button", { name: "Clear all (2)" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Done|Save|Apply/ })).toHaveCount(0);
    await expect(page.locator("#since-last-visit")).toContainText("Nov 1, 2026");
    // Today's visit is recorded for next time; a reload keeps this visit's "since".
    const stored = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY))!);
    expect(stored.lastVisit).not.toBe("2026-11-01");
    await page.reload();
    await expect(page.locator("#since-last-visit")).toContainText("Nov 1, 2026");
    // Unticking edits the choices in place.
    await (await choice(page, "Raising children or expecting")).uncheck();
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
    await page.goto("/");
    await expect(page.getByLabel("Remember on this device")).toBeChecked();
    await page.getByLabel("Remember on this device").uncheck();
    expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
    await expect(await choice(page, RENT)).toBeChecked();
    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(boxes(page).and(page.locator(":checked"))).toHaveCount(0);
    await expect(await choice(page, RENT)).not.toBeChecked();
    await expect(lede(page)).toHaveText(EMPTY_LEDE);
    await expect(page.locator("#your-life")).toHaveCount(0);
    expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
  });

  test("a stale or tampered stored value can't select anything unknown, and isn't restored unless remembered", async ({ page }) => {
    // Seeded once: an init script runs again on reload, and the reload below must read the tampered value.
    await page.addInitScript((k) => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem(k, JSON.stringify({ choices: ["renter", "<script>", 7], remember: true }));
    }, KEY);
    await page.goto("/");
    await expect(await choice(page, RENT)).toBeChecked();
    await expect(page.getByRole("button", { name: "Clear all (1)" })).toBeVisible();
    await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: "x" })), KEY);
    await page.reload();
    await expect(boxes(page).first()).toBeAttached();
    await expect(await choice(page, RENT)).not.toBeChecked();
  });
});

test("network failure: an error with Try again, and the retry succeeds", async ({ page }) => {
  let fail = true;
  await page.route("**/api/edition", (route) => (fail ? route.abort() : route.continue()));
  await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: true })), KEY);
  await page.goto("/");
  await expect(page.getByRole("alert").filter({ hasText: "The bills couldn’t be loaded" })).toBeVisible();
  // The public edition is server-rendered and still there.
  await expect(page.locator("#texas article").first()).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator("#your-life")).toBeVisible();
});

test("keyboard: Tab moves from box to box in reading order, Space ticks, and nothing moves", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  const rent = await choice(page, RENT);
  await rent.focus();
  const before = await page.evaluate(() => scrollY);
  const box = (await chooser(page).locator("label.prefs__option").first().boundingBox())!;
  await page.keyboard.press("Space");
  await expect(rent).toBeChecked();
  await expect(page.locator("#your-life")).toBeVisible();
  // Focus stays on the box, the page doesn't scroll and the box doesn't move.
  await expect(rent).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(before);
  expect((await chooser(page).locator("label.prefs__option").first().boundingBox())!.y).toBeCloseTo(box.y, 0);
  await page.keyboard.press("Tab");
  const own = await choice(page, "Owning a home");
  await expect(own).toBeFocused();
  // The focused box shows a focus ring.
  const ring = await own.evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(ring).toBe("solid");
});

test.describe("layout", () => {
  for (const [width, height, span] of [[1440, 900, 4], [1920, 1080, 3], [2560, 1440, 3], [3440, 1440, 3]] as const) {
    test(`at ${width}×${height} the choices are a ${span}-column sidebar beside the bills, in one page scroll`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: true })), KEY);
      await page.goto("/");
      await expect(page.locator("#your-life article").first()).toBeVisible();
      const side = (await page.locator(".explore__side").boundingBox())!;
      const results = (await page.locator(".explore__results").boundingBox())!;
      const explore = (await page.locator(".explore").boundingBox())!;
      // Side by side, both in view: the sidebar on the left edge, the reading area beside it to the right edge.
      expect(Math.round(side.x)).toBe(Math.round(explore.x));
      expect(results.x).toBeGreaterThan(side.x + side.width);
      expect(Math.round(results.x + results.width)).toBe(Math.round(explore.x + explore.width));
      expect(Math.abs(results.y - side.y)).toBeLessThanOrEqual(1);
      // Spans of the 12-column grid: 4 + 8, or 3 + 9 from 1920.
      const ratio = (results.width + 1) / (side.width + 1);
      expect(ratio).toBeGreaterThan(span === 4 ? 1.8 : 2.7);
      expect(ratio).toBeLessThan(span === 4 ? 2.3 : 3.4);
      // One natural page scroll: nothing scrolls on its own, and the sidebar sticks only when it fits the window.
      for (const sel of ["#your-edition", "#edition-chooser", ".explore__results"]) {
        expect(await page.locator(sel).evaluate((el) => getComputedStyle(el).overflowY), sel).toBe("visible");
      }
      const [position, h] = await page.locator(".explore__side").evaluate((el) => [getComputedStyle(el).position, el.getBoundingClientRect().height]);
      if (position === "sticky") expect(h as number).toBeLessThanOrEqual(height);
      // Ticking changes the bills in place: the box stays put and keeps focus, and the page doesn't move.
      const own = await choice(page, "Owning a home");
      const at = (await own.locator("xpath=..").boundingBox())!;
      const y = await page.evaluate(() => scrollY);
      await own.check();
      await expect(page.getByRole("button", { name: "Clear all (2)" })).toBeVisible();
      expect((await own.locator("xpath=..").boundingBox())!.y).toBeCloseTo(at.y, 0);
      await expect(own).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(y);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  test("on a phone the choices come first as one plain list, and one tap reaches the bills", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: true })), KEY);
    await page.goto("/");
    await expect(page.locator("#your-life article").first()).toBeVisible();
    const side = (await page.locator(".explore__side").boundingBox())!;
    const results = (await page.locator(".explore__results").boundingBox())!;
    expect(results.y).toBeGreaterThan(side.y + side.height - 1);
    // One choice a line, every one the column's width, no box around it.
    const rows = chooser(page).locator(".prefs__area[open] .prefs__panel > .prefs__options > li > label.prefs__option");
    const widths = new Set(await rows.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width))));
    expect(widths.size).toBe(1);
    expect(await rows.first().evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("0px");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.getByRole("link", { name: /^View \d[\d,]* relevant bills?$/ }).click();
    await expect(page.locator("#your-life-heading")).toBeInViewport();
  });

  test("a field's jobs and the regions are refinements, under their choice", async ({ page }) => {
    await page.goto("/");
    await ready(page);
    const nurse = await refinement(page, "Nurse");
    await nurse.check();
    await expect(areaOf(page, "Work & business").locator(".prefs__summary .prefs__count")).toHaveText("1 chosen");
    // Unticking the field clears its jobs too.
    const field = await choice(page, "Health care");
    await field.check();
    await field.uncheck();
    await expect(nurse).not.toBeChecked();
    await expect(boxes(page).and(page.locator(":checked"))).toHaveCount(0);
  });
});

test.describe("status accuracy", () => {
  test("proposals are never presented as law, and dates say they apply only if passed", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["homeowner", "k12", "small_business"], remember: true })), KEY);
    await page.goto("/");
    await expect(page.locator("#your-life article").first()).toBeVisible();
    const lines = await page.locator("article .story__status").allInnerTexts();
    expect(lines.length).toBeGreaterThan(0);
    for (const text of lines) {
      if (/Would take effect/.test(text)) expect(text).toMatch(/if passed/);
      if (/Would go to voters/.test(text)) expect(text).toMatch(/if the Legislature passes it/);
      if (/FILED|REFERRED|IN COMMITTEE/i.test(text)) expect(text).toMatch(/not law/);
    }
  });
});

for (const width of [390, 1440, 2560, 3440]) {
  test(`edition layout at ${width}px: no overflow, no axe violations`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter", "healthcare"], remember: true })), KEY);
    await page.goto("/");
    await expect(page.locator("#your-work article").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await axeViolations(page)).toEqual([]);
  });
}
