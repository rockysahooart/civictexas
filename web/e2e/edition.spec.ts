import { expect, test, type Page, type Request } from "@playwright/test";
import { axeViolations } from "./helpers";
import prefs from "../src/lib/impact/preferences.json";
import taxonomy from "../src/lib/impact/taxonomy.json";

// The reader's own edition on the front page. Read-only against the public record: choices live in the browser,
// and the only data request (/api/edition) carries no parameters.
const KEY = "texcivic.edition.v1";

const checkbox = (page: Page, label: string) =>
  page.locator("#edition-chooser label").filter({ hasText: label }).first().locator('input[type="checkbox"]');

async function ready(page: Page) {
  // Counts appear beside each choice once the bills have loaded.
  await expect(page.locator("#edition-chooser label .meta").first()).toBeVisible();
}

test.describe("first visit", () => {
  test("shows the public edition at once and the choices open, with nothing chosen", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("What the Texas Legislature could change");
    await expect(page.locator("#texas article").first()).toBeVisible();
    await expect(page.locator("#your-edition-heading")).toHaveText("Tell TexCivic about your life and work");
    await expect(page.locator("#edition-chooser")).toBeVisible();
    await expect(page.locator("#your-life, #your-work, #new-proposals, #since-last-visit")).toHaveCount(0);
    // Laws taking effect: dates from the official record only; proposals' dates are marked "if passed".
    await expect(page.locator("#taking-effect")).toContainText(/If passed|No law on this site/);
  });
});

test.describe("personalization", () => {
  test("choosing updates the page without a reload, a form or a change of address", async ({ page }) => {
    const requests: Request[] = [];
    page.on("request", (r) => requests.push(r));
    await page.goto("/");
    await ready(page);
    const url = page.url();
    await checkbox(page, "I rent").check();
    await expect(page.locator("#your-edition-heading")).toHaveText("For someone who rents");
    await expect(page.locator("#your-life")).toBeVisible();
    await checkbox(page, "Raising children").check();
    await expect(page.locator("#your-edition-heading")).toHaveText("For someone who rents and is raising children");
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
    await expect(work.locator(".why-for-you").first()).toContainText("For someone who is a nurse");
    // The chooser opens the occupations once their field is chosen.
    await page.getByRole("button", { name: "Change what applies to you" }).click();
    await expect(checkbox(page, "Nurse")).toBeChecked();
  });

  test("every choice either shows cited stories or says plainly that nothing is analyzed yet", async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto("/");
    await ready(page);
    const labels = await page.locator("#edition-chooser > div > div").first().locator("label").allInnerTexts();
    const fields = await page.locator("#edition-chooser ul.chooser-grid > li > label").allInnerTexts();
    const names = [...labels, ...fields].map((t) => t.split("\n")[0].trim());
    expect(names.length).toBeGreaterThanOrEqual(40);
    for (const name of names) {
      const box = checkbox(page, name);
      await box.check();
      const section = (await box.evaluate((el) => Boolean(el.closest("fieldset")?.querySelector("legend.sr-only")))) ? "#your-work" : "#your-life";
      const count = await page.locator("#edition-chooser label").filter({ hasText: name }).first().locator(".meta").innerText();
      if (/Still being analyzed/.test(count)) {
        // Never "nothing affects you": the page says the analysis isn't done, and points to the public edition.
        await expect(page.locator(section), name).toContainText("We’re still analyzing legislation relevant to your circumstances.");
        await expect(page.locator(`${section} a[href="#texas"]`), name).toBeVisible();
      } else {
        // The count beside the choice is exactly the number of stories the section can show.
        const n = Number(count.match(/\d+/)![0]);
        await expect(page.locator(`${section}-heading`), name).toContainText(String(n));
        const more = page.locator(section).getByRole("button", { name: /^Show \d+ more$/ });
        if (await more.count()) await more.click();
        await expect(page.locator(`${section} article`), name).toHaveCount(n);
        const first = page.locator(`${section} article`).first();
        await expect(first.locator(".why-for-you"), name).toBeVisible();
        await expect(first, name).toContainText("Who could be affected");
        await expect(first.locator('a[rel="external"]'), name).toHaveAttribute("href", /capitol\.texas\.gov|^https?:/);
        if (n < 3) await expect(page.locator(`${section} a[href="#texas"]`), name).toBeVisible();
      }
      // The public edition stays on the page whatever is chosen.
      await expect(page.locator("#texas article").first(), name).toBeVisible();
      await page.getByRole("button", { name: "Reset" }).click();
    }
  });

  test("possibly related bills are listed apart from the edition and never described as affecting anyone", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["driver"], remember: true })), KEY);
    await page.goto("/");
    await page.getByRole("button", { name: "Possibly related bills, not yet analyzed" }).click();
    const related = page.getByRole("region", { name: /Possibly related/ });
    await expect(related).toContainText("No reviewed analysis says who they affect or how");
    await expect(related.locator("article")).toHaveCount(0);
    const shown = await related.locator("li a").allInnerTexts();
    const edition = await page.locator("#your-life article a[rel=external]").evaluateAll((a) => a.map((x) => x.textContent));
    for (const id of shown) expect(edition.join(" ")).not.toContain(`${id} `);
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
      await expect(story.locator(".why-for-you"), lens.label).toBeVisible();
      await expect(story, lens.label).toContainText("Who could be affected");
      await expect(story.locator('a[rel="external"]').first(), lens.label).toHaveAttribute("href", /^https?:/);
    }
  }
});

test.describe("returning visitor", () => {
  test("keeps choices, folds the chooser into editable chips, and shows developments since the last visit", async ({ page }) => {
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
    await expect(page.locator("#your-edition-heading")).toHaveText("For someone who has a child in school and is raising children");
    await expect(page.locator("#edition-chooser")).toBeHidden();
    await expect(page.getByRole("list", { name: "What you chose" }).getByRole("button")).toHaveCount(2);
    await expect(page.locator("#since-last-visit")).toContainText("Nov 1, 2026");
    // Today's visit is recorded for next time; a reload keeps this visit's "since".
    const stored = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY))!);
    expect(stored.lastVisit).not.toBe("2026-11-01");
    await page.reload();
    await expect(page.locator("#since-last-visit")).toContainText("Nov 1, 2026");
    // Removing a chip edits the choices in place.
    await page.getByRole("button", { name: /Raising children/ }).click();
    await expect(page.locator("#your-edition-heading")).toHaveText("For someone who has a child in school");
  });

  test("Reset clears everything; unticking Remember keeps choices only in this tab", async ({ page }) => {
    await page.addInitScript((k) => {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem(k, JSON.stringify({ choices: ["renter"], remember: true }));
        sessionStorage.setItem("seeded", "1");
      }
    }, KEY);
    await page.goto("/");
    await page.getByRole("button", { name: "Change what applies to you" }).click();
    await page.getByLabel("Remember my choices on this device").uncheck();
    expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
    await expect(page.locator("#your-edition-heading")).toHaveText("For someone who rents");
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.locator("#your-edition-heading")).toHaveText("Tell TexCivic about your life and work");
    expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
  });

  test("a stale or tampered stored value can't select anything unknown", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ choices: ["renter", "<script>", 7], remember: "x" })), KEY);
    await page.goto("/");
    await expect(page.locator("#your-edition-heading")).toHaveText("For someone who rents");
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

test("keyboard: choices are checkboxes reachable with Tab and set with Space", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  const box = checkbox(page, "I rent");
  await box.focus();
  await page.keyboard.press("Space");
  await expect(box).toBeChecked();
  await expect(page.locator("#your-edition-heading")).toHaveText("For someone who rents");
  await page.keyboard.press("Tab");
  await expect(checkbox(page, "I own a home")).toBeFocused();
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
