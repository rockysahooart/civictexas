import { expect, test, type Page, type Request } from "@playwright/test";
import { axeViolations } from "./helpers";
import prefs from "../src/lib/impact/preferences.json";
import taxonomy from "../src/lib/impact/taxonomy.json";

// The reader's own edition on the front page. Read-only against the public record: choices live in the browser,
// and the only data request (/api/edition) carries no parameters.
const KEY = "texcivic.edition.v1";

// The preference panel: two tab lists of categories (life, work) and one stage showing the open category's options.
type Raw = { label: string; options?: { label: string }[]; occupations?: { label: string }[] };
const FACETS = prefs.facets as Raw[];
const FIELDS = prefs.industries as Raw[];
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const tab = (page: Page, kind: "life" | "work", label: string) =>
  page.getByRole("tablist", { name: kind === "life" ? "Your life" : "Your work" }).getByRole("tab", { name: new RegExp(`^${escape(label)}`) });
const stage = (page: Page) => page.locator('#edition-chooser [role="tabpanel"][data-active="true"]');

/** Opens the category an option belongs to, and returns the option's checkbox. A field's own box is "I work in this field". */
async function option(page: Page, label: string) {
  const facet = FACETS.find((f) => f.options!.some((o) => o.label === label));
  if (facet) {
    await tab(page, "life", facet.label).click();
    return stage(page).getByRole("checkbox", { name: label, exact: true });
  }
  const field = FIELDS.find((f) => f.label === label || f.occupations!.some((o) => o.label === label));
  if (!field) throw new Error(`No option named ${label}`);
  await tab(page, "work", field.label).click();
  return stage(page).getByRole("checkbox", { name: field.label === label ? "I work in this field" : label, exact: true });
}

const lede = (page: Page) => page.locator("#your-edition-lede");

async function ready(page: Page) {
  await expect(stage(page).getByRole("checkbox").first()).toBeVisible();
}

test.describe("first visit", () => {
  test("shows the public edition at once and the choices open, with nothing chosen", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("What bills in the Texas Legislature could mean for you");
    await expect(page.locator("#texas article").first()).toBeVisible();
    await expect(page.locator("#your-edition-heading")).toHaveText("Choose what applies to you");
    // Every category is a tab, and the first one's options are open.
    await expect(page.getByRole("tablist", { name: "Your life" }).getByRole("tab")).toHaveCount(FACETS.length);
    await expect(page.getByRole("tablist", { name: "Your work" }).getByRole("tab")).toHaveCount(FIELDS.length);
    await expect(tab(page, "life", FACETS[0].label)).toHaveAttribute("aria-selected", "true");
    await ready(page);
    await expect(page.locator("#your-life, #your-work, #new-proposals, #since-last-visit")).toHaveCount(0);
    // Laws taking effect: dates from the official record only; proposals' dates are marked "if passed".
    await expect(page.locator("#taking-effect")).toContainText(/If passed|No new laws are set to take effect soon/);
  });
});

test.describe("personalization", () => {
  test("choosing updates the page without a reload, a form or a change of address", async ({ page }) => {
    const requests: Request[] = [];
    page.on("request", (r) => requests.push(r));
    await page.goto("/");
    await ready(page);
    const url = page.url();
    await (await option(page, "I rent")).check();
    await expect(page.locator("#your-edition-heading")).toHaveText("For you");
    await expect(lede(page)).toContainText("someone who rents");
    await expect(page.locator("#your-life")).toBeVisible();
    // The category shows how many of its options are chosen, and the tray lists the choice.
    await expect(tab(page, "life", "Home")).toHaveAccessibleName("Home 1 chosen");
    await expect(page.getByRole("list", { name: "What you chose" }).getByRole("button")).toHaveAccessibleName("Remove I rent");
    await (await option(page, "Raising children")).check();
    await expect(lede(page)).toContainText("someone who rents and is raising children");
    expect(page.url()).toBe(url);
    const stored = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY))!);
    expect(stored.choices).toEqual(["renter", "parent"]);
    // Privacy: no request says what was chosen.
    for (const r of requests) {
      expect(r.url(), r.url()).not.toMatch(/renter|parent|choices/);
      expect(r.postData() ?? "").not.toMatch(/renter|parent/);
      if (r.url().includes("/api/")) expect(new URL(r.url()).search).toBe("");
    }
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
    await expect(lede(page)).toContainText("someone who is a nurse");
    // The panel opens on the category that holds the choice; the token names the job and its field.
    await expect(tab(page, "work", "Health care")).toHaveAttribute("aria-selected", "true");
    await expect(stage(page).getByRole("checkbox", { name: "Nurse", exact: true })).toBeChecked();
    await expect(page.getByRole("list", { name: "What you chose" })).toContainText("Nurse (health care)");
    // A closed category draws nothing, not even the check mark of a chosen option.
    await tab(page, "life", "Home").click();
    const leaks = await page.locator('.prefs__panel[data-active="false"] *').evaluateAll((els) =>
      els.filter((e) => getComputedStyle(e).visibility !== "hidden" && getComputedStyle(e).display !== "none").length,
    );
    expect(leaks).toBe(0);
  });

  test("every choice either shows cited stories or says plainly that nothing is analyzed yet", async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto("/");
    await ready(page);
    const life = FACETS.flatMap((f) => f.options!).map((o) => ({ name: o.label, section: "#your-life" }));
    const fields = FIELDS.map((f) => ({ name: f.label, section: "#your-work" }));
    expect(life.length + fields.length).toBeGreaterThanOrEqual(36);
    for (const { name, section } of [...life, ...fields]) {
      await (await option(page, name)).check();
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
  const KEYED = "texcivic.edition.v1";
  for (const { kind, lens, ids } of categories) {
    expect(ids.length, lens.label).toBeGreaterThan(0);
    await page.goto("/");
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEYED, JSON.stringify({ choices: ids, remember: true })]);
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
  test("keeps choices in a tray of removable tokens, and shows developments since the last visit", async ({ page }) => {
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
    await expect(lede(page)).toContainText("someone who has a child in school and is raising children");
    await expect(page.getByRole("list", { name: "What you chose" }).getByRole("button")).toHaveCount(2);
    // On a desktop the categories stay open beside the tray; there is nothing to submit.
    await expect(tab(page, "life", "School")).toHaveAccessibleName("School 1 chosen");
    await expect(page.getByRole("button", { name: /Done|Save|Apply/ })).toHaveCount(0);
    await expect(page.locator("#since-last-visit")).toContainText("Nov 1, 2026");
    // Today's visit is recorded for next time; a reload keeps this visit's "since".
    const stored = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY))!);
    expect(stored.lastVisit).not.toBe("2026-11-01");
    await page.reload();
    await expect(page.locator("#since-last-visit")).toContainText("Nov 1, 2026");
    // Removing a chip edits the choices in place.
    await page.getByRole("button", { name: /Raising children/ }).click();
    await expect(lede(page)).not.toContainText("raising children");
    await expect(lede(page)).toContainText("someone who has a child in school");
  });

  test("Clear all clears everything; unticking Remember keeps choices only in this tab", async ({ page }) => {
    await page.addInitScript((k) => {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: true }));
        sessionStorage.setItem("seeded", "1");
      }
    }, KEY);
    await page.goto("/");
    await page.getByLabel("Remember on this device").uncheck();
    expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
    await expect(lede(page)).toContainText("someone who rents");
    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(page.locator("#your-edition-heading")).toHaveText("Choose what applies to you");
    expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
  });

  test("a stale or tampered stored value can't select anything unknown", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter", "<script>", 7], remember: "x" })), KEY);
    await page.goto("/");
    await expect(lede(page)).toContainText("someone who rents");
    await expect(page.getByRole("list", { name: "What you chose" }).getByRole("button")).toHaveCount(1);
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

test("keyboard: arrow keys move between categories, Tab reaches the options, Space sets them", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  // Each list of categories is one Tab stop; the arrow keys move within it and open each category.
  await tab(page, "life", "Home").focus();
  await page.keyboard.press("ArrowRight");
  await expect(tab(page, "life", "Work")).toBeFocused();
  await expect(tab(page, "life", "Work")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(tab(page, "life", FACETS.at(-1)!.label)).toBeFocused();
  await page.keyboard.press("Home");
  await expect(tab(page, "life", "Home")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(tab(page, "work", FIELDS[0].label)).toBeFocused();
  await page.keyboard.press("Tab");
  const box = stage(page).getByRole("checkbox", { name: "I rent", exact: true });
  await expect(box).toBeFocused();
  await page.keyboard.press("Space");
  await expect(box).toBeChecked();
  await expect(lede(page)).toContainText("someone who rents");
  await expect(tab(page, "life", "Home")).toHaveAccessibleName("Home 1 chosen");
  await page.keyboard.press("Tab");
  await expect(stage(page).getByRole("checkbox", { name: "I own a home", exact: true })).toBeFocused();
});

test.describe("panel layout", () => {
  for (const [width, height] of [[1440, 900], [1920, 1080], [2560, 1440], [3440, 1440]] as const) {
    test(`at ${width}×${height} every category is in the first screen, and the options keep one size`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      await ready(page);
      const tabs = page.locator('#edition-chooser [role="tab"]');
      expect(await tabs.count()).toBe(FACETS.length + FIELDS.length);
      for (const t of await tabs.all()) {
        const box = (await t.boundingBox())!;
        expect(box.y + box.height, await t.innerText()).toBeLessThanOrEqual(height);
      }
      // The panel, from its heading to the end of the tray, fits in one screen.
      const top = (await page.locator("#your-edition-heading").boundingBox())!.y;
      const tray = (await page.locator(".prefs__tray").boundingBox())!;
      const stageBox = (await page.locator(".prefs__stage").boundingBox())!;
      expect(Math.max(tray.y + tray.height, stageBox.y + stageBox.height) - top).toBeLessThanOrEqual(height);
      // Opening another category changes neither the stage's size nor the page's height.
      const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
      for (const label of ["Health care", "Also"]) {
        await tab(page, "life", label).click();
        expect((await page.locator(".prefs__stage").boundingBox())!.height).toBe(stageBox.height);
      }
      await tab(page, "work", "Health care").click();
      expect((await page.locator(".prefs__stage").boundingBox())!.height).toBe(stageBox.height);
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(pageHeight);
    });
  }

  test("on a phone a returning visitor sees the tray, and the categories open on request", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: true })), KEY);
    await page.goto("/");
    await expect(lede(page)).toContainText("someone who rents");
    await expect(page.getByRole("list", { name: "What you chose" }).getByRole("button")).toHaveCount(1);
    await expect(page.getByRole("tablist", { name: "Your life" })).toBeHidden();
    await page.getByRole("button", { name: "Change your interests" }).click();
    await expect(page.getByRole("tablist", { name: "Your life" })).toBeVisible();
    await expect(stage(page).getByRole("checkbox", { name: "I rent", exact: true })).toBeChecked();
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
