import { expect, test, type Page, type Request } from "@playwright/test";
import { axeViolations } from "./helpers";
import prefs from "../src/lib/impact/preferences.json";
import taxonomy from "../src/lib/impact/taxonomy.json";

// The reader's own edition on the front page. Read-only against the public record: choices live in the browser,
// and the only data request (/api/edition) carries no parameters.
const KEY = "texcivic.edition.v2";
const RETIRED = "texcivic.edition.v1";

// The interests: every option is a checkbox in plain sight, in four areas, "Home & family", "Health & wellbeing",
// "Money & everyday life" and "Work & business". No tabs, tray, folding or submit; the bills change as you tick, as
// on All bills. Nothing is ticked on arrival, and choices are kept only if "Remember on this device" is ticked.
type Raw = { label: string; options?: { label: string }[]; occupations?: { label: string }[] };
const FACETS = prefs.facets as Raw[];
const FIELDS = prefs.industries as Raw[];
const OPTIONS = FACETS.flatMap((f) => f.options!).length + FIELDS.length + FIELDS.flatMap((f) => f.occupations!).length;
const AREAS = ["Home & family", "Health & wellbeing", "Money & everyday life", "Work & business"];
const chooser = (page: Page) => page.locator("#edition-chooser");
const area = (page: Page, name: string) => chooser(page).getByRole("group", { name, exact: true });
/** The interest boxes only, not "Remember on this device". */
const boxes = (page: Page) => chooser(page).locator(".prefs__area").getByRole("checkbox");

/** An option's checkbox. A job's name also says its field, e.g. "Nurse (health care)". */
function option(page: Page, label: string) {
  if (FACETS.some((f) => f.options!.some((o) => o.label === label)) || FIELDS.some((f) => f.label === label))
    return chooser(page).getByRole("checkbox", { name: label, exact: true });
  const field = FIELDS.find((f) => f.occupations!.some((o) => o.label === label));
  if (!field) throw new Error(`No option named ${label}`);
  return area(page, "Work & business").getByRole("checkbox", { name: `${label} (${field.label.toLowerCase()})`, exact: true });
}

const lede = (page: Page) => page.locator("#your-edition-lede");

async function ready(page: Page) {
  await expect(chooser(page).getByRole("checkbox").first()).toBeAttached();
}

test.describe("first visit", () => {
  test("shows Texas bills at once and every option in four areas, with nothing chosen", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("What bills in the Texas Legislature could mean for you");
    await expect(page.locator("#texas article").first()).toBeVisible();
    await expect(page.locator("#your-edition-heading")).toHaveText("For you");
    await expect(lede(page)).toHaveText("Tick anything that fits. The bills relevant to you appear as you go.");
    // Every option is a checkbox on the page, in one of four named areas; nothing to open first and nothing to submit.
    await expect(boxes(page)).toHaveCount(OPTIONS);
    for (const name of AREAS) await expect(area(page, name).getByRole("heading", { name, exact: true })).toBeVisible();
    await expect(chooser(page).locator(".prefs__area")).toHaveCount(4);
    // Nothing is ticked, nothing is remembered and nothing folds.
    await expect(boxes(page).and(page.locator(":checked"))).toHaveCount(0);
    await expect(page.getByLabel("Remember on this device")).not.toBeChecked();
    await expect(page.locator("#your-edition").getByRole("button", { name: /Change your choices|Hide the options/ })).toHaveCount(0);
    await expect(chooser(page).getByRole("tab")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Done|Save|Apply|Show results|Change your interests/ })).toHaveCount(0);
    await expect(page.locator("#your-life, #your-work, #new-proposals, #since-last-visit")).toHaveCount(0);
    // The bills that reach the most Texans sit right under the options.
    const prefsBox = (await chooser(page).boundingBox())!;
    const texas = (await page.locator("#texas-heading").boundingBox())!;
    expect(texas.y).toBeGreaterThan(prefsBox.y + prefsBox.height);
    // The page's one statement of coverage is under the options, and nowhere else on the page.
    await expect(page.locator(".prefs__coverage")).toContainText(/So far we’ve analyzed [\d,]+ of the [\d,]+ bills on this site/);
    await expect(page.getByText(/analyzed so far|we’ve analyzed \d+ of/)).toHaveCount(1);
    // Laws taking effect: dates from the official record only; proposals' dates are marked "if passed".
    await expect(page.locator("#taking-effect")).toContainText(/If passed|No new laws are set to take effect soon/);
  });

  test("choices made before this version, kept without asking, are removed and not restored", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: true })), RETIRED);
    await page.goto("/");
    await expect(boxes(page).first()).toBeAttached();
    await expect(option(page, "I rent")).not.toBeChecked();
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
    await option(page, "I rent").scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => scrollY);
    await option(page, "I rent").check();
    await expect(cta).toHaveText(/^View \d[\d,]* relevant bills? ↓$/);
    const count = async () => Number((await cta.innerText()).replace(/\D/g, ""));
    const one = await count();
    // Ticking never scrolls the page.
    expect(await page.evaluate(() => scrollY)).toBe(y);
    await option(page, "Medicare").check();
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
    await option(page, "I rent").check();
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
    await option(page, "I rent").check();
    await expect(lede(page).getByRole("link")).toHaveText(/^View \d[\d,]* relevant bills? ↓$/);
    await expect(page.locator("#your-life")).toBeVisible();
    // The ticked box is the record of the choice; Clear all counts them.
    await expect(page.getByRole("button", { name: "Clear all (1)" })).toBeVisible();
    await option(page, "Raising children").check();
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
    await expect(option(page, "I rent")).not.toBeChecked();
  });

  test("ticking Remember keeps the choices on this device and restores them on the next visit", async ({ page }) => {
    await page.goto("/");
    await ready(page);
    await option(page, "I rent").check();
    await page.getByLabel("Remember on this device").check();
    expect(JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY))!)).toMatchObject({ choices: ["renter"], remember: true });
    await page.reload();
    await expect(option(page, "I rent")).toBeChecked();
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
    // The job's box is ticked, under its field in Work & business, and its name says the field.
    await expect(option(page, "Nurse")).toBeChecked();
    await expect(boxes(page).and(page.locator(":checked"))).toHaveCount(1);
  });

  test("every choice either shows cited stories or says plainly that nothing is analyzed yet", async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto("/");
    await ready(page);
    const life = FACETS.flatMap((f) => f.options!).map((o) => ({ name: o.label, section: "#your-life" }));
    const fields = FIELDS.map((f) => ({ name: f.label, section: "#your-work" }));
    expect(life.length + fields.length).toBeGreaterThanOrEqual(36);
    for (const { name, section } of [...life, ...fields]) {
      await option(page, name).check();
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
        await expect(first.locator('a[rel="external"]'), name).toHaveAttribute("href", /capitol\.texas\.gov|^https?:/);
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
    const edition = new Set(await page.locator("#your-life article .story__status a").allInnerTexts());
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
    await expect(option(page, "A K–12 student in the family")).toBeChecked();
    await expect(option(page, "Raising children")).toBeChecked();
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
    await option(page, "Raising children").uncheck();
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
    await expect(option(page, "I rent")).toBeChecked();
    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(boxes(page).and(page.locator(":checked"))).toHaveCount(0);
    await expect(option(page, "I rent")).not.toBeChecked();
    await expect(lede(page)).toHaveText("Tick anything that fits. The bills relevant to you appear as you go.");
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
    await expect(option(page, "I rent")).toBeChecked();
    await expect(page.getByRole("button", { name: "Clear all (1)" })).toBeVisible();
    await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: "x" })), KEY);
    await page.reload();
    await expect(boxes(page).first()).toBeAttached();
    await expect(option(page, "I rent")).not.toBeChecked();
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
  const rent = option(page, "I rent");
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
  await expect(option(page, "I own a home")).toBeFocused();
  // The focused box shows a focus ring.
  const ring = await option(page, "I own a home").evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(ring).toBe("solid");
});

test.describe("layout", () => {
  for (const [width, height] of [[1440, 900], [1920, 1080], [2560, 1440], [3440, 1440]] as const) {
    test(`at ${width}×${height} the four areas are four equal columns above the bills, in one page scroll`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: true })), KEY);
      await page.goto("/");
      await expect(page.locator("#your-life article").first()).toBeVisible();
      // Four areas side by side: titles on one line, columns of equal width on the page grid.
      const titles = await chooser(page).locator(".prefs__title").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
      expect(titles).toHaveLength(4);
      for (const t of titles) expect(Math.round(t.y)).toBe(Math.round(titles[0].y));
      const cols = await chooser(page).locator(".prefs__area").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
      for (const c of cols) expect(Math.abs(c.width - cols[0].width)).toBeLessThanOrEqual(1);
      for (let i = 1; i < 4; i++) expect(cols[i].x).toBeGreaterThan(cols[i - 1].x + cols[i - 1].width);
      // The interests span the page; the bills for you take the wide columns and Texas a narrower one beside them.
      const rail = (await page.locator("#your-edition").boundingBox())!;
      const main = (await page.locator(".foryou-main").boundingBox())!;
      const side = (await page.locator(".foryou-side").boundingBox())!;
      expect(Math.round(main.x)).toBe(Math.round(rail.x));
      expect(Math.round(cols[0].x)).toBe(Math.round(rail.x));
      expect(main.y).toBeGreaterThan(rail.y + rail.height);
      expect(side.x).toBeGreaterThan(main.x + main.width);
      expect(main.width).toBeGreaterThan(side.width * 1.8);
      expect(rail.width).toBeGreaterThanOrEqual(main.width + side.width);
      // One scroll: nothing sticks, folds or scrolls on its own.
      for (const sel of ["#your-edition", "#edition-chooser", ".foryou-main", ".foryou-side"]) {
        const cs = await page.locator(sel).evaluate((el) => [getComputedStyle(el).position, getComputedStyle(el).overflowY]);
        expect(cs, sel).toEqual(["static", "visible"]);
      }
      // The options change the bills as they're ticked, and the box stays where it was.
      const at = (await option(page, "I own a home").locator("xpath=..").boundingBox())!;
      await option(page, "I own a home").check();
      await expect(page.getByRole("button", { name: "Clear all (2)" })).toBeVisible();
      expect((await option(page, "I own a home").locator("xpath=..").boundingBox())!.y).toBeCloseTo(at.y, 0);
      await expect(option(page, "I own a home")).toBeFocused();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  test("on a phone the interests are one plain list, and one tap reaches the bills", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: true })), KEY);
    await page.goto("/");
    await expect(page.locator("#your-life article").first()).toBeVisible();
    // One option a line, every one the column's width (a field's jobs indented under it), no box around it.
    const rows = chooser(page).locator(".prefs__options:not(.prefs__options--jobs) > li > label.prefs__option");
    const widths = new Set(await rows.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width))));
    expect(widths.size).toBe(1);
    expect(await rows.first().evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("0px");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.getByRole("link", { name: /^View \d[\d,]* relevant bills?$/ }).click();
    await expect(page.locator("#your-life-heading")).toBeInViewport();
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
