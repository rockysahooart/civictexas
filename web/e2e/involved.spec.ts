import { expect, test } from "@playwright/test";

const OFFICIAL_HOST = /^https:\/\/([a-z0-9-]+\.)*(texas\.gov|votetexas\.gov)\//;

async function involved(page: import("@playwright/test").Page, path: string) {
  await page.goto(path);
  const section = page.locator("section#involved");
  await expect(section.getByRole("heading", { level: 2, name: "What you can do" })).toBeVisible();
  return section;
}

test.describe("What you can do", () => {
  test("follows “Where it stands” and is in the section index", async ({ page }) => {
    await involved(page, "/bills/89R/HB2");
    const h2s = await page.getByRole("heading", { level: 2 }).allTextContents();
    expect(h2s.indexOf("What you can do")).toBe(h2s.indexOf("Where it stands") + 1);
    const nav = page.getByRole("navigation", { name: "Sections of this record" });
    await expect(nav.getByRole("link", { name: "What you can do" })).toHaveAttribute("href", "#involved");
  });

  test("every link is an official government site and sends no referrer", async ({ page }) => {
    for (const path of ["/bills/89R/HB2", "/bills/89R/SB3", "/bills/89R/HJR1", "/bills/90R/HB101"]) {
      const section = await involved(page, path);
      const links = section.getByRole("link");
      expect(await links.count(), path).toBeGreaterThan(0);
      for (const link of await links.all()) {
        const href = (await link.getAttribute("href"))!;
        // Help Mode source links may be internal; participation links are official sites.
        if (href.startsWith("/")) continue;
        expect(href, path).toMatch(OFFICIAL_HOST);
        if (!(await link.evaluate((el) => !!el.closest("aside")))) {
          expect(await link.getAttribute("rel"), href).toContain("noreferrer");
        }
      }
      // No forms, buttons or cards: nothing is collected here.
      await expect(section.locator("form, input, button")).toHaveCount(0);
    }
  });

  test("enacted: agency rules are open now; the process is complete", async ({ page }) => {
    const section = await involved(page, "/bills/89R/HB2");
    await expect(section.getByRole("heading", { level: 3, name: "What you can do now" })).toBeVisible();
    await expect(section.getByRole("heading", { level: 4, name: /Comment on agency rules/ })).toBeVisible();
    await expect(section.getByText("The legislative process for this bill is complete.")).toBeVisible();
    await expect(section.getByRole("heading", { name: "If the bill moves forward" })).toHaveCount(0);
  });

  test("vetoed: nothing more can happen to this bill", async ({ page }) => {
    const section = await involved(page, "/bills/89R/SB3");
    await expect(section.getByText(/The Governor vetoed this bill/)).toBeVisible();
    await expect(section.getByText(/Nothing more can happen to this bill/)).toBeVisible();
    await expect(section.getByRole("heading", { level: 4 })).toHaveText(["Find who represents you"]);
  });

  test("died when the session ended", async ({ page }) => {
    const section = await involved(page, "/bills/89R/HB1");
    await expect(section.getByText(/89th Legislature's regular session ended before this bill finished/)).toBeVisible();
    await expect(section.getByText(/hearing on [A-Z][a-z]+ \d/)).toHaveCount(0);
  });

  test("joint resolution with the Secretary of State: voters decide", async ({ page }) => {
    const section = await involved(page, "/bills/89R/HJR1");
    await expect(section.getByRole("link", { name: /VoteTexas\.gov/ })).toBeVisible();
    await expect(section.getByText("Voters decide what happens next.")).toBeVisible();
    await expect(section.getByText(/Governor/)).toHaveCount(0);
  });

  test("a bill still moving separates what's open now from what comes later", async ({ page }) => {
    const section = await involved(page, "/bills/90R/HB101");
    await expect(section.getByRole("heading", { level: 3, name: "What you can do now" })).toBeVisible();
    // Later steps are one step away (components/more.tsx), as a continuation of what is open now.
    await section.locator("summary", { hasText: /^If the bill moves forward/ }).click();
    await expect(section.getByRole("heading", { level: 3, name: "If the bill moves forward" })).toBeVisible();
    await expect(section.getByRole("link", { name: /Who Represents Me/ })).toHaveAttribute("href", "https://wrm.capitol.texas.gov/");
    // Hearings appear under "What you can do now" only when the official history lists one.
    const listed = section.getByText(/The official history lists a public hearing on this bill/);
    if ((await listed.count()) === 0) {
      await expect(section.getByRole("heading", { level: 4, name: "Testify at a committee hearing" })).toBeVisible();
    }
  });

  test("Help Mode explains participation; off by default", async ({ page, baseURL }) => {
    const section = await involved(page, "/bills/90R/HB101");
    await expect(section.getByRole("complementary", { name: "Help: Getting involved" })).toBeHidden();
    await page.context().addCookies([{ name: "ct_help", value: "on", url: baseURL! }]);
    await page.reload();
    await expect(section.getByRole("complementary", { name: "Help: Getting involved" })).toBeVisible();
    // One guide note above the list; each step's own text already explains it.
    await expect(section.getByRole("complementary")).toHaveCount(1);
  });

  for (const width of [375, 768, 1280]) {
    test(`layout at ${width}px: rows on shared rules, no overflow`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const section = await involved(page, "/bills/90R/HB101");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const rows = section.locator("ol > li");
      const first = (await rows.first().boundingBox())!;
      const second = (await rows.nth(1).boundingBox())!;
      // Rows share a left edge and are separated by whitespace, not rules.
      expect(Math.abs(first.x - second.x)).toBeLessThan(1);
      expect(await rows.first().evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("0px");
      expect(second.y - (first.y + first.height)).toBeGreaterThanOrEqual(16);
      expect(await rows.first().evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
      if (width >= 768) {
        const title = (await rows.first().getByRole("heading", { level: 4 }).boundingBox())!;
        const body = (await rows.first().locator("p").first().boundingBox())!;
        expect(body.x).toBeGreaterThan(title.x + 100);
      }
    });
  }
});
