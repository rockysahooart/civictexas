import { expect, test } from "@playwright/test";
import { expectNoProblems, watchConsole } from "./helpers";

test.describe("Help Mode", () => {
  test("is off by default and server-rendered from the cookie", async ({ page, request, baseURL }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-help", "off");
    await expect(page.getByRole("switch", { name: "Help Mode" })).toHaveAttribute("aria-checked", "false");
    // With the cookie, the first HTML response already has Help Mode on (no flash, no hydration change).
    const html = await (await request.get(`${baseURL}/bills`, { headers: { cookie: "ct_help=on" } })).text();
    expect(html).toMatch(/<html[^>]*data-help="on"/);
    expect(html).toContain('aria-checked="true"');
  });

  test("toggling keeps route, scroll, filters and typed input, and fetches nothing", async ({ page }) => {
    const problems = watchConsole(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/bills?session=89R&sort=number");
    await page.locator("#q").fill("teacher pay");
    await page.mouse.wheel(0, 900);
    await page.waitForTimeout(200);
    const before = await page.evaluate(() => ({ url: location.href, y: scrollY, session: (document.querySelector("#session") as HTMLSelectElement).value }));
    const requests: string[] = [];
    // Next.js prefetches links as they scroll into view; those aren't caused by the toggle.
    page.on("request", (r) => {
      if (!r.headers()["next-router-prefetch"]) requests.push(r.url());
    });
    await page.getByRole("switch", { name: "Help Mode" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-help", "on");
    await expect(page.getByRole("status").filter({ hasText: "Help Mode on" })).toBeVisible();
    const after = await page.evaluate(() => ({ url: location.href, y: scrollY, session: (document.querySelector("#session") as HTMLSelectElement).value }));
    expect(after.url).toBe(before.url);
    expect(after.session).toBe(before.session);
    await expect(page.locator("#q")).toHaveValue("teacher pay");
    expect(requests).toEqual([]);
    expect((await page.context().cookies()).find((c) => c.name === "ct_help")?.value).toBe("on");
    await expectNoProblems(problems);
  });

  test("keeps the reading position in a long record", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // Wait for streamed sections, or the page grows after we scroll.
    await page.goto("/bills/89R/HB2", { waitUntil: "networkidle" });
    // Put a heading deep in the record on the reading line, so the probe measures text, not a section's blank space.
    await page.evaluate(() => scrollTo(0, document.getElementById("impact-heading")!.getBoundingClientRect().top + scrollY - 130));
    const probe = () => page.evaluate(() => {
      // The top reading line, just below the sticky bars (the same line the toggle anchors).
      const el = document.elementFromPoint(200, 140)!;
      return { text: el.textContent?.trim().slice(0, 40), top: Math.round(el.getBoundingClientRect().top) };
    });
    // Click where the sticky button is on screen, as a person would. (Locator
    // clicks scroll the page first, which would move the reading position.)
    const box = (await page.getByRole("switch", { name: "Help Mode" }).boundingBox())!;
    const press = () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const before = await probe();
    await press();
    await expect(page.locator("html")).toHaveAttribute("data-help", "on");
    expect(await probe()).toEqual(before);
    await press();
    await expect(page.locator("html")).toHaveAttribute("data-help", "off");
    expect(await probe()).toEqual(before);
  });

  test("preference persists across reloads and navigation", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("switch", { name: "Help Mode" }).click();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-help", "on");
    await page.getByRole("link", { name: "Search", exact: true }).first().click();
    await expect(page).toHaveURL(/\/bills/);
    await expect(page.locator("html")).toHaveAttribute("data-help", "on");
    await expect(page.getByRole("switch", { name: "Help Mode" })).toHaveAttribute("aria-checked", "true");
  });

  test("help content is hidden from everyone when off and shown when on", async ({ page, baseURL }) => {
    await page.goto("/bills/89R/HB2");
    await expect(page.getByRole("complementary", { name: /Help:/ })).toHaveCount(0);
    await page.context().addCookies([{ name: "ct_help", value: "on", url: baseURL! }]);
    await page.reload();
    await expect(page.locator("#status").getByRole("complementary", { name: /Help:/ }).first()).toBeVisible();
    // Record panels hold more notes; open them all.
    await page.evaluate(() => document.querySelectorAll("#record details").forEach((d) => ((d as HTMLDetailsElement).open = true)));
    await expect.poll(() => page.getByRole("complementary", { name: /Help:/ }).count()).toBeGreaterThan(3);
    // Essential information never depends on Help Mode.
    await page.context().addCookies([{ name: "ct_help", value: "off", url: baseURL! }]);
    await page.reload();
    await expect(page.locator("#status").getByText(/^Became law/)).toBeVisible();
    // The official source stays visible without opening any panel.
    await expect(page.locator("header").getByRole("link", { name: "Texas Legislature Online" })).toBeVisible();
    await expect(page.locator("#status").getByText("When it takes effect", { exact: true }).first()).toBeVisible();
  });

  test("definitions open by click or keyboard and close with Escape", async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: "ct_help", value: "on", url: baseURL! }]);
    await page.goto("/bills/89R/HB2#people");
    const term = page.getByRole("button", { name: "Authors (definition)", exact: true });
    await expect(term).toHaveAttribute("aria-expanded", "false");
    await term.focus();
    await page.keyboard.press("Enter");
    await expect(term).toHaveAttribute("aria-expanded", "true");
    const def = page.locator(`#${await term.getAttribute("aria-controls")}`.replace(/:/g, "\\:"));
    await expect(def).toContainText("files the bill");
    await page.keyboard.press("Escape");
    await expect(term).toHaveAttribute("aria-expanded", "false");
    await expect(def).toBeHidden();
  });

  test("status guidance matches the official record", async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: "ct_help", value: "on", url: baseURL! }]);
    await page.goto("/bills/89R/HB2");
    await expect(page.locator("#status").getByText(/^Became law/)).toBeVisible();
    await expect(page.getByText(/official history says "See remarks for effective date"/)).toBeVisible();
    await page.goto("/bills/90R/HB101");
    await expect(page.getByText("Proposed, not law", { exact: true })).toBeVisible();
    await expect(page.getByText(/official history (records|says)/)).toHaveCount(0); // no effective date for a proposal
    await page.goto("/bills/89R/HJR1");
    await expect(page.getByText(/needs voter approval|did not become law|not law/i).first()).toBeVisible();
  });
});
