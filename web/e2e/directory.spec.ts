import { expect, test } from "@playwright/test";

test.describe("Bill index", () => {
  test("the directory lists 10 records per page, newest filing first, each with its filing date", async ({ page }) => {
    await page.goto("/bills");
    const rows = page.locator('section[aria-labelledby="results-heading"] ol > li');
    await expect(rows).toHaveCount(10);
    await expect(page.getByText(/Showing 1–10 of [\d,]+ · newest filings first/)).toBeVisible();
    const dates = await rows.evaluateAll((items) =>
      items.map((li) => /Filed (\w{3}\.? \d{1,2}, \d{4})/.exec(li.textContent ?? "")?.[1] ?? ""),
    );
    expect(dates.every(Boolean)).toBe(true);
    const times = dates.map((d) => Date.parse(d.replace(".", "")));
    expect([...times].sort((a, b) => b - a)).toEqual(times);
    await expect(page.locator("#sort")).toHaveValue("filed");
  });

  test("bill number search finds the bill", async ({ page }) => {
    await page.goto("/bills?q=HB+2&session=89R");
    await expect(page.getByRole("heading", { level: 3 }).first()).toContainText("HB 2");
  });

  test("filters come from the URL, show as removable chips, and survive pagination", async ({ page }) => {
    await page.goto("/bills?session=90R&chamber=house&sort=number");
    await expect(page.locator("#session")).toHaveValue("90R");
    await expect(page.locator("#chamber")).toHaveValue("house");
    const chips = page.getByRole("list", { name: "Active filters" });
    await expect(chips.getByRole("link")).toHaveCount(2);
    const next = page.getByRole("link", { name: /Next/ });
    await expect(next).toHaveAttribute("href", /session=90R/);
    await expect(next).toHaveAttribute("href", /chamber=house/);
    await expect(next).toHaveAttribute("href", /sort=number/);
    await chips.getByRole("link", { name: /Filed in the House/ }).click();
    await expect(page).toHaveURL(/session=90R/);
    await expect(page).not.toHaveURL(/chamber=/);
  });

  test("invalid parameters are reported, not silently dropped", async ({ page }) => {
    await page.goto("/bills?session=banana&status=nope");
    await expect(page.getByText("Part of this search address couldn't be used")).toBeVisible();
    await expect(page.getByText(/session, status/)).toBeVisible();
  });

  test("empty results offer working recovery", async ({ page }) => {
    await page.goto("/bills?q=zzzqqqxx&session=90R");
    await expect(page.getByText("No bills match this search")).toBeVisible();
    await page.getByRole("link", { name: "Search again without filters" }).click();
    await expect(page).toHaveURL(/q=zzzqqqxx/);
    await expect(page).not.toHaveURL(/session=/);
  });

  test("a page past the end says so and links to page 1", async ({ page }) => {
    await page.goto("/bills?page=999");
    await expect(page.getByText("There is no page 999 for this search")).toBeVisible();
    await expect(page.getByRole("link", { name: "Go to the first page" })).toHaveAttribute("href", "/bills");
  });

  test("a record links back to the visitor's search", async ({ page }) => {
    // On phones an entry opens the record directly (on desktop it previews; see below).
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/bills?session=89R&sort=number");
    await page.getByRole("heading", { level: 3 }).first().getByRole("link").click();
    await expect(page.getByRole("link", { name: /Back to your results/ })).toHaveAttribute("href", "/bills?session=89R&sort=number");
  });

  test("filters fold away on mobile and open when active", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/bills");
    await expect(page.locator("details").filter({ hasText: "Filters and sorting" })).not.toHaveAttribute("open", "");
    await page.goto("/bills?status=signed");
    await expect(page.locator("details").filter({ hasText: "Filters and sorting" })).toHaveAttribute("open", "");
  });
});

test.describe("whole-entry links", () => {
  for (const [path, width] of [["/", 375], ["/", 1280], ["/bills", 375]] as const) {
    {
      test(`${path} at ${width}px: clicking the caption or blank space opens the bill`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        const row = page.locator("ol > li").filter({ has: page.locator("a.entry-link") }).first();
        const link = row.locator("a.entry-link");
        await expect(link).toHaveCount(1); // one link per entry, nothing nested
        const href = await link.getAttribute("href");
        await row.scrollIntoViewIfNeeded();
        // Caption text (covered by the entry link by design, so click by position).
        const caption = (await row.locator("p").first().boundingBox())!;
        await page.mouse.click(caption.x + 8, caption.y + caption.height / 2);
        await expect(page).toHaveURL(new RegExp(`${href}$`));
        await page.goBack();
        await row.scrollIntoViewIfNeeded();
        // Empty space at the entry's bottom-right corner.
        const box = (await row.boundingBox())!;
        await page.mouse.click(box.x + box.width - 4, box.y + box.height - 4);
        await expect(page).toHaveURL(new RegExp(`${href}$`));
        await page.goBack();
        await row.scrollIntoViewIfNeeded();
        const cursor = await row.locator("p").first().evaluate((el) => {
          const r = el.getBoundingClientRect();
          return getComputedStyle(document.elementFromPoint(r.left + 2, r.top + 2)!).cursor;
        });
        expect(cursor).toBe("pointer");
      });
    }
  }

  test("/bills at 1280px: a click previews the record beside the index; the preview opens the full record", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/bills");
    const preview = page.getByRole("region", { name: "Record preview" });
    const entries = page.locator("ol > li").filter({ has: page.locator("a.entry-link") });
    const first = await entries.nth(0).locator("a.entry-link").getAttribute("data-preview-label");
    // The first result is previewed by default and marked as selected.
    await expect(preview.getByRole("heading", { level: 2 })).toHaveText(first!);
    const second = entries.nth(1);
    const label = (await second.locator("a.entry-link").getAttribute("data-preview-label"))!;
    await second.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => scrollY);
    const caption = (await second.locator("p").nth(1).boundingBox())!;
    await page.mouse.click(caption.x + 8, caption.y + caption.height / 2);
    await expect(page).toHaveURL(/\/bills\?preview=/);
    await expect(preview.getByRole("heading", { level: 2 })).toHaveText(label);
    await expect(second).toHaveAttribute("data-selected", "true");
    await expect(second.locator("a.entry-link")).toHaveAttribute("aria-current", "true");
    await expect(page.getByRole("status").filter({ hasText: `Showing ${label} in the preview` })).toBeAttached();
    // Index position is kept.
    expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(50);
    // The preview leads to the full record.
    await preview.getByRole("link", { name: new RegExp(`Open the full record of ${label}`) }).click();
    await expect(page).toHaveURL(new RegExp(`/bills/\\w+/${label.replace(" ", "")}$`));
  });

  test("/bills at 1280px: a modified click still opens the record itself", async ({ page, context }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/bills");
    const link = page.locator("a.entry-link").nth(1);
    const href = (await link.getAttribute("href"))!;
    const [popup] = await Promise.all([context.waitForEvent("page"), link.click({ modifiers: ["ControlOrMeta"] })]);
    await expect(popup).toHaveURL(new RegExp(`${href}$`));
    await expect(page).toHaveURL(/\/bills$/);
  });

  test("/bills/?preview= shared address shows that record", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/bills?preview=89R-HB2");
    await expect(page.getByRole("region", { name: "Record preview" }).getByRole("heading", { level: 2 })).toHaveText("HB 2");
    // An unknown record falls back to the first result instead of failing.
    await page.goto("/bills?preview=89R-HB99999");
    await expect(page.getByRole("region", { name: "Record preview" }).getByRole("heading", { level: 2 })).toBeVisible();
  });

  test("keyboard focus outlines the whole entry", async ({ page }) => {
    await page.goto("/bills");
    const link = page.locator("a.entry-link").first();
    await expect(link).toBeVisible();
    await link.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    const outline = await link.evaluate((el) => getComputedStyle(el, "::after").outlineStyle);
    expect(outline).toBe("solid");
  });
});

test.describe("stage timeline", () => {
  test("is a non-interactive graphic with an explicit current stage", async ({ page }) => {
    await page.goto("/bills/89R/HB2");
    const stages = page.getByRole("list", { name: "Legislative stages" });
    await expect(stages.locator("li")).toHaveCount(4);
    await expect(stages.locator("a, button")).toHaveCount(0);
    await expect(page.getByText(/Completed all 4 stages|Current stage: .+, stage \d of 4/)).toHaveCount(1);
    const cursor = await stages.locator("li").first().evaluate((el) => getComputedStyle(el).cursor);
    expect(cursor).toBe("auto");
  });
});
