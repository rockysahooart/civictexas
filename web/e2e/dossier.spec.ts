import { expect, test } from "@playwright/test";

test.describe("Bill dossier", () => {
  test("shows identity, status, legislators and votes from the record", async ({ page }) => {
    await page.goto("/bills/89R/HB2");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("HB 2");
    await expect(page.getByText("Signed by the Governor").first()).toBeVisible();
    await expect(page.getByText("Buckley (R, District 54), Bernal (D, District 123), Guillen (R, District 31)")).toBeVisible();
    await expect(page.getByText("Creighton (R, District 4)")).toBeVisible();
    await expect(page.locator("#vote-houseRV303")).toBeAttached();
    await expect(page.getByText(/Party and district for the 89th Legislature are from Open States/)).toBeVisible();
  });

  test("90th Legislature records show no supplementary party or district", async ({ page }) => {
    await page.goto("/bills/90R/HB101");
    await expect(page.getByText(/\((R|D), District/)).toHaveCount(0);
  });

  test("bill text keeps official markup and offers section navigation", async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: "ct_help", value: "on", url: baseURL! }]);
    await page.goto("/bills/89R/HB2");
    const doc = page.getByRole("region", { name: "Official bill text" });
    await expect(doc).toBeVisible();
    expect(await doc.locator("ins, del").count()).toBeGreaterThan(0);
    const sections = page.getByText(/Sections in this version/);
    await sections.click();
    const first = page.getByRole("link", { name: "Section 1.01" }).or(page.getByRole("link", { name: "Section 1" })).first();
    await expect(first).toBeVisible();
  });

  test("version switching keeps the reader in the documents section", async ({ page }) => {
    await page.goto("/bills/89R/HB2");
    const versions = page.getByRole("navigation", { name: "Bill versions" }).getByRole("link");
    // The documents section can stream in after load on a remote server.
    await expect(versions.nth(1)).toBeVisible();
    await versions.first().click();
    await expect(page).toHaveURL(/version=.+#text/);
    await expect(versions.first()).toHaveAttribute("aria-current", "page");
  });

  test("keyboard: skip link, section index and Help Mode are reachable", async ({ page }) => {
    await page.goto("/bills/89R/HB2");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
    const toggle = page.getByRole("button", { name: "Help Mode" });
    await toggle.focus();
    await page.keyboard.press("Space");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    const historyLink = page.getByRole("navigation", { name: "Sections of this record" }).getByRole("link", { name: "History" });
    await historyLink.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#history$/);
  });

  test("a missing bill explains coverage", async ({ page }) => {
    await page.goto("/bills/89R/HB9999");
    await expect(page.getByRole("heading", { name: "Bill not in our index" })).toBeVisible();
  });

  test("report form: invalid details are explained and the text is kept", async ({ page }) => {
    // Never submits a valid report here: this server may be connected to production.
    await page.goto("/bills/89R/HB2");
    const form = page.locator("details").filter({ hasText: "Report a problem with this information" }).last();
    await form.locator("summary").click();
    await form.getByLabel("What kind of problem?").selectOption("other");
    const details = form.getByLabel("Details");
    await details.evaluate((el) => el.removeAttribute("minlength"));
    await details.fill("short");
    await form.getByRole("button", { name: "Send report" }).click();
    await expect(form.getByRole("alert")).toContainText("Please describe the problem");
    await expect(details).toHaveValue("short");
  });
});
