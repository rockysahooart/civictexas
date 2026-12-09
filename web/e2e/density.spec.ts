import { expect, test, type Page } from "@playwright/test";

// Information density (docs/design-system.md, "Information density"): each page shows the essentials and puts
// supporting material one deliberate step away, with the More pattern (components/more.tsx), and draws at most five
// quiet dividers. The front page's introduction and For you belong to their own components and specs.

const PAGES = [
  "/",
  "/bills",
  "/bills/90R/HB101",
  "/bills/89R/HB2",
  "/legislature",
  "/calendar",
  "/transparency",
  "/about",
  "/awaiting-impact-analysis",
] as const;

/** Horizontal rules in main at least 40% of its width: borders on page structure, not inside tables, figures or
 *  controls, and not in closed disclosures. */
function dividers(page: Page) {
  return page.evaluate(() => {
    const main = document.querySelector("main")!;
    const width = main.getBoundingClientRect().width;
    const out: string[] = [];
    for (const el of main.querySelectorAll("*")) {
      if (el.closest("table, svg, input, select, textarea, button, .sr-only, [hidden], .front-intro, .discover")) continue;
      if (el.closest("details:not([open]) > :not(summary)")) continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      const r = el.getBoundingClientRect();
      if (r.width < width * 0.4 || r.height === 0) continue;
      for (const side of ["Top", "Bottom"] as const)
        if (parseFloat(cs[`border${side}Width`]) > 0 && cs[`border${side}Style`] !== "none")
          out.push(`${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 3).join(".")} (${side.toLowerCase()})`);
    }
    return out;
  });
}

for (const width of [390, 1440]) {
  test(`at most five quiet dividers a page at ${width}px`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 900 });
    for (const path of PAGES) {
      await page.goto(path);
      const found = await dividers(page);
      expect(found.length, `${path}: ${found.join(", ")}`).toBeLessThanOrEqual(5);
    }
  });
}

test("a continuation opens in place and its toggle moves to the end", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/transparency");
  const more = page.locator("#votes").locator("xpath=..").locator("details.more");
  const toggle = more.locator(":scope > summary");
  await expect(toggle.locator(".more__label")).toHaveText("Read more");
  await expect(page.getByText("Senate member votes are not included.")).toBeHidden();
  await toggle.click();
  await expect(page.getByText("Senate member votes are not included.")).toBeVisible();
  await expect(toggle.locator(".more__less")).toHaveText("Show less");
  await expect(toggle.locator(".more__label")).toBeHidden();
  const order = await more.evaluate((d) => {
    const s = d.querySelector("summary")!.getBoundingClientRect();
    const b = d.querySelector(".more__body")!.getBoundingClientRect();
    return s.top >= b.bottom - 1;
  });
  expect(order, "the toggle follows the text it revealed").toBe(true);
});

test("a link to a section opens its whole text", async ({ page }) => {
  await page.goto("/transparency#summaries");
  await expect(page.getByText("How a summary is made:")).toBeVisible();
  // The essential limit stays in view without opening anything.
  await page.goto("/transparency");
  await expect(page.getByText(/Summaries can still be wrong or leave something out/)).toBeVisible();
  await expect(page.getByText("How a summary is made:")).toBeHidden();
});

test("phones: the transparency contents are one step away", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/transparency");
  const contents = page.getByRole("navigation", { name: "On this page" });
  await expect(contents.getByRole("link", { name: "Voting records" })).toBeHidden();
  await contents.getByText("On this page (14 sections)").click();
  await expect(contents.getByRole("link", { name: "Voting records" })).toBeVisible();
});

test("bill page: the caption is one step away, the official page stays in view", async ({ page }) => {
  await page.goto("/bills/90R/HB101");
  const header = page.locator("header.bill-header");
  await expect(header.getByRole("link", { name: "Texas Legislature Online" })).toBeVisible();
  const caption = header.locator("details.more");
  await expect(caption.locator(".more__label")).toHaveText("Official caption");
  await expect(caption.locator(".type-official")).toBeHidden();
  await caption.locator(":scope > summary").click();
  await expect(caption.locator(".type-official").last()).toBeVisible();
});

test("bill page: three groups first, the rest as a continuation of the list", async ({ page }) => {
  await page.goto("/bills/90R/SB237");
  const impact = page.locator("#impact");
  const lists = impact.locator("ul.space-y-5");
  await expect(lists.first().locator(":scope > li")).toHaveCount(3);
  const more = impact.locator("details.more").first();
  await expect(more.locator(":scope > summary > .more__label")).toHaveText(/^Show \d+ more groups?$/);
  await more.locator(":scope > summary").click();
  await expect(lists.nth(1).locator(":scope > li").first()).toBeVisible();
  // The legal qualification never moves behind a disclosure.
  await expect(impact.getByText(/This isn’t legal advice\./)).toBeVisible();
});

test("bill page: what you can do now is in view, later steps one step away", async ({ page }) => {
  await page.goto("/bills/90R/HB101");
  const section = page.locator("#involved");
  await expect(section.getByRole("heading", { level: 3, name: "What you can do now" })).toBeVisible();
  const later = section.locator("details.more");
  await expect(later.locator(":scope > summary > .more__label")).toHaveText(/^If the bill moves forward \(\d+ steps?\)$/);
  await expect(section.getByRole("heading", { level: 3, name: "If the bill moves forward" })).toBeHidden();
  await later.locator(":scope > summary").click();
  await expect(section.getByRole("heading", { level: 3, name: "If the bill moves forward" })).toBeVisible();
});

test("front page: four stories under the featured one, the rest one step away", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const texas = page.locator("#texas");
  await expect(texas.locator(".edition__stories > .edition__briefs > li")).toHaveCount(4);
  const more = texas.locator(".edition__more");
  await expect(more.locator(":scope > summary > .more__label")).toHaveText(/^Show \d+ more bills?$/);
  await more.locator(":scope > summary").click();
  await expect(more.locator(".edition__brief").first()).toBeVisible();
});

test("story groups keep their hanging indent without overlapping words", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const overlaps = await page.locator("#texas .story__who li").evaluateAll((items) =>
    items.flatMap((li) => {
      const tail = li.querySelector(".keep-together");
      if (!tail) return [];
      // The kept-together words start where the line starts, never 1rem before it.
      return getComputedStyle(tail).textIndent === "0px" ? [] : [li.textContent ?? ""];
    }),
  );
  expect(overlaps).toEqual([]);
});
