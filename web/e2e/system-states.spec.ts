import { expect, test } from "@playwright/test";
import { expectNoProblems, watchConsole } from "./helpers";

const UNAVAILABLE = process.env.E2E_UNAVAILABLE_URL;
const WRITE = process.env.E2E_WRITE_URL;

test.describe("database unavailable", () => {
  test.skip(!UNAVAILABLE, "set E2E_UNAVAILABLE_URL to an app started with an unreachable database");
  for (const path of ["/", "/bills", "/bills/89R/HB2"]) {
    test(`${path} explains the outage and what still works`, async ({ page }) => {
      const problems = watchConsole(page);
      const response = await page.goto(`${UNAVAILABLE}${path}`);
      expect(response!.status()).toBeLessThan(500);
      await expect(page.getByText("Legislative records can't be loaded right now")).toBeVisible();
      await expect(page.getByRole("link", { name: "Texas Legislature Online" }).first()).toBeVisible();
      await expectNoProblems(problems.filter((p) => !/status of 50\d/.test(p)));
    });
  }
});

test.describe("report submissions on a disposable database", () => {
  test.skip(!WRITE, "set E2E_WRITE_URL to an app on a local, disposable database");
  test.describe.configure({ mode: "serial" });

  async function send(page: import("@playwright/test").Page, details: string) {
    const form = page.locator("details").filter({ hasText: "Report a problem with this information" }).last();
    if (!(await form.evaluate((d) => (d as HTMLDetailsElement).open))) await form.locator("summary").click();
    await form.getByLabel("What kind of problem?").selectOption("inaccurate");
    await form.getByLabel("Details").fill(details);
    await form.getByRole("button", { name: "Send report" }).click();
    return form;
  }

  test("success, then rate limit with the text kept", async ({ page, request }) => {
    // A fresh client address per run, so earlier runs' reports don't count against this one.
    await page.setExtraHTTPHeaders({ "x-forwarded-for": `203.0.113.${Date.now() % 250}` });
    const bills = await (await request.get(`${WRITE}/bills?sort=number`)).text();
    // A different bill per run: the database also limits reports per bill per day.
    const hrefs = [...new Set([...bills.matchAll(/href="(\/bills\/[^"]+\/[A-Z]+\d+)"/g)].map((m) => m[1]))];
    const href = hrefs[Math.floor(Date.now() / 1000) % hrefs.length];
    await page.goto(`${WRITE}${href}#sources`);
    const form = await send(page, "End-to-end test report 1, please ignore.");
    await expect(form.getByRole("status").filter({ hasText: "Your report was received" })).toBeVisible();
    let limited = false;
    for (let i = 2; i <= 7 && !limited; i++) {
      await send(page, `End-to-end test report ${i}, please ignore.`);
      limited = await form.getByText("Too many reports").isVisible().catch(() => false);
      if (!limited) await page.waitForTimeout(150);
    }
    expect(limited).toBe(true);
    await expect(form.getByLabel("Details")).toHaveValue(/End-to-end test report \d/);
  });

  test("a dropped connection is explained and nothing is lost", async ({ page, context, request }) => {
    const bills = await (await request.get(`${WRITE}/bills?sort=number`)).text();
    const href = /href="(\/bills\/[^"]+\/[A-Z]+\d+)"/.exec(bills)![1];
    await page.goto(`${WRITE}${href}#sources`);
    await context.setOffline(true);
    await expect(page.getByText("You appear to be offline")).toBeVisible();
    const form = await send(page, "Offline test report, please ignore.");
    await expect(form.getByRole("alert")).toContainText("connection failed");
    await expect(form.getByLabel("Details")).toHaveValue("Offline test report, please ignore.");
    await context.setOffline(false);
  });
});

test.describe("transparency", () => {
  test("old methodology links redirect and keep their section", async ({ page }) => {
    await page.goto("/methodology#summaries");
    await expect(page).toHaveURL(/\/transparency#summaries$/);
    await expect(page.getByRole("heading", { level: 1, name: "Sources and transparency" })).toBeVisible();
    await expect(page.locator("#summaries")).toBeInViewport();
  });

  test("footer links to transparency, privacy and corrections", async ({ page }) => {
    await page.goto("/");
    const footer = page.getByRole("navigation", { name: "Site information" });
    for (const name of ["Sources and transparency", "Privacy", "Report an error", "About"])
      await expect(footer.getByRole("link", { name })).toBeVisible();
  });
});
