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
    await expect(page.getByText("Some of this search couldn’t be used")).toBeVisible();
    await expect(page.getByText(/session, status/)).toBeVisible();
  });

  test("empty results offer working recovery", async ({ page }) => {
    await page.goto("/bills?q=zzzqqqxx&session=90R");
    await expect(page.getByText("No bills match your search")).toBeVisible();
    await page.getByRole("link", { name: "Search again without filters" }).click();
    await expect(page).toHaveURL(/q=zzzqqqxx/);
    await expect(page).not.toHaveURL(/session=/);
  });

  test("a page past the end says so and links to page 1", async ({ page }) => {
    await page.goto("/bills?page=999");
    await expect(page.getByText("This search doesn’t have a page 999")).toBeVisible();
    await expect(page.getByRole("link", { name: "Go to the first page" })).toHaveAttribute("href", "/bills");
  });

  test("a record links back to the visitor's search", async ({ page }) => {
    // On phones an entry opens the record directly (on desktop it previews; see below).
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/bills?session=89R&sort=number");
    await page.getByRole("heading", { level: 3 }).first().getByRole("link").click();
    await expect(page.getByRole("link", { name: /Back to your results/ })).toHaveAttribute("href", "/bills?session=89R&sort=number");
  });

  test("filters fold away on mobile, in a sheet even when active; open in the page from desktop when active", async ({ page }) => {
    // Phones and tablets: one row that opens the filters in a bottom sheet (components/sheet.tsx), so an active filter
    // never pushes the results down; its count is on the row and its chips are over the results.
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/bills?status=signed");
    await expect(page.getByTestId("bill-filters").locator(".sheet-trigger")).toBeVisible();
    await expect(page.getByTestId("bill-filters").locator(".sheet-trigger")).toContainText("(1 active)");
    await expect(page.getByLabel("Status")).toBeHidden();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/bills");
    await expect(page.locator("details").filter({ hasText: "Filter and sort" })).not.toHaveAttribute("open", "");
    await page.goto("/bills?status=signed");
    await expect(page.locator("details").filter({ hasText: "Filter and sort" })).toHaveAttribute("open", "");
  });
});

test.describe("whole-entry links", () => {
  for (const [path, width] of [["/bills", 375]] as const) {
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
    await preview.getByRole("link", { name: new RegExp(`See the full bill for ${label}`) }).click();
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

// From desktop up the directory reads in one narrow column: search, Filter and sort and Find bills by who they're
// relevant to take columns 1–5, like the list under them; each bill is a card (white, 16px corners), the one in the
// preview has a 2px cobalt edge, and the preview beside it (columns 6–12) is a card too. Phones keep the ruled list.
for (const width of [1024, 1440, 1920, 2560, 3440]) {
  test(`/bills at ${width}px: narrow controls over a list of cards, beside a preview card`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/bills");
    await expect(page.locator("a.entry-link").first()).toBeVisible();
    const r = await page.evaluate(() => {
      const box = (el: Element | null) => el!.getBoundingClientRect();
      const cards = [...document.querySelectorAll(".bill-index > li")];
      const card = (el: Element) => { const cs = getComputedStyle(el); return { bg: cs.backgroundColor, radius: cs.borderTopLeftRadius, edge: cs.boxShadow }; };
      return {
        form: box(document.querySelector('form[role="search"]')),
        impact: box(document.querySelector("#impact-heading")!.closest("section")),
        list: box(document.querySelector(".bill-index")),
        preview: box(document.querySelector('[aria-label="Record preview"]')),
        cards: cards.map(card),
        selected: cards.findIndex((el) => el.hasAttribute("data-selected")),
        previewCard: card(document.querySelector(".record-card")!),
        gap: cards.length > 1 ? box(cards[1]).top - box(cards[0]).bottom : 0,
        scroll: document.documentElement.scrollWidth - innerWidth,
      };
    });
    const at = `at ${width}px`;
    // The controls end where the list ends: five of the twelve columns.
    expect(Math.abs(r.form.right - r.list.right), at).toBeLessThanOrEqual(1);
    expect(Math.abs(r.impact.right - r.list.right), at).toBeLessThanOrEqual(1);
    expect(r.list.width / (r.preview.right - r.list.left), at).toBeLessThan(0.45);
    expect(r.preview.left, at).toBeGreaterThan(r.list.right);
    for (const c of [...r.cards, r.previewCard]) {
      expect(c.bg, at).toBe("rgb(255, 255, 255)");
      expect(c.radius, at).toBe("16px");
    }
    expect(r.gap, at).toBe(12);
    expect(r.selected, at).toBe(0);
    expect(r.cards[0].edge, at).toMatch(/rgb\(\d+, \d+, \d+\) 0px 0px 0px 2px inset/);
    expect(r.scroll, at).toBe(0);
  });
}

test("/bills at 390px: phones keep the ruled list", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/bills");
  await expect(page.locator("a.entry-link").first()).toBeVisible();
  const bg = await page.locator(".bill-index > li").first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe("rgba(0, 0, 0, 0)");
});
