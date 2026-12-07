import { expect, test } from "@playwright/test";

// Two typefaces: Inter for everything, Source Serif 4 for the Legislature's own
// words (official captions and bill text). No monospace anywhere. Both are
// self-hosted and must actually load.
for (const path of ["/", "/bills", "/bills/89R/HB2", "/legislature", "/transparency", "/about"]) {
  test(`${path}: only the brand faces load and are applied`, async ({ page }) => {
    const fontRequests: string[] = [];
    page.on("request", (r) => {
      if (r.resourceType() === "font") fontRequests.push(r.url());
    });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    // Faces use font-display: swap, so a face first needed after the initial layout
    // (the serif captions) can still be loading when fonts.ready resolves. Wait for it.
    if (await page.locator(".type-caption, .type-official").count()) {
      await page.waitForFunction(() => [...document.fonts].some((f) => /serif/i.test(f.family) && f.status === "loaded"), null, { timeout: 10_000 });
    }
    const result = await page.evaluate(() => {
      const loaded = [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/['"]/g, ""));
      const family = (el: Element | null) => (el ? getComputedStyle(el).fontFamily : "");
      return {
        loaded,
        body: family(document.body),
        h1: family(document.querySelector("main :is(.type-display, .type-title, .type-pillar)")),
        meta: family(document.querySelector(".meta, .type-label")),
        official: family(document.querySelector(".type-caption, .type-official")),
        families: [...new Set([...document.querySelectorAll("body *")].map((el) => getComputedStyle(el).fontFamily.split(",")[0].trim()))],
      };
    });
    // next/font/local names the faces after their variables: "sans" and "serif".
    expect(result.loaded.some((f) => /sans/i.test(f))).toBe(true);
    expect(result.body).toMatch(/sans/i);
    if (result.h1) expect(result.h1).toMatch(/sans/i);
    if (result.meta) expect(result.meta).toMatch(/sans/i);
    if (result.official) {
      expect(result.official).toMatch(/serif/i);
      expect(result.loaded.some((f) => /serif/i.test(f))).toBe(true);
    }
    // The Next.js development overlay brings its own face; it is never in a production build.
    for (const f of result.families.filter((f) => !f.startsWith("__nextjs"))) {
      expect(f, `font in use on ${path}`).toMatch(/sans|serif/i);
      expect(f, `no monospace on ${path}`).not.toMatch(/mono|courier|plex|typewriter/i);
    }
    // Self-hosted: every font file comes from this site.
    for (const url of fontRequests) expect(new URL(url).origin).toBe(new URL(page.url()).origin);
  });
}

test("brand name, wordmark, credit and social metadata", async ({ page, request }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/TexCivic/);
  const home = page.getByRole("link", { name: /^TexCivic\s*, home/ });
  await expect(home).toBeVisible();
  await expect(home.locator(".wordmark")).toHaveText("TexCivic, home");
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute("content", "TexCivic");
  const og = await page.locator('meta[property="og:image"]').getAttribute("content");
  const image = await request.get(new URL(og!).pathname);
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toContain("image/png");
  await expect(page.locator("body")).not.toContainText("Civic Texas");

  const credit = page.locator("footer").getByRole("link", { name: "Rocky Sahoo" });
  await expect(credit).toHaveAttribute("href", "https://rockysahoo.space");
  await expect(page.locator("footer")).toContainText("Designed and developed by Rocky Sahoo");
  await page.goto("/about");
  await expect(page.locator("main header p").nth(1)).toHaveText(
    "TexCivic is an independent, nonpartisan civic information platform designed and developed by Rocky Sahoo to make Texas legislation easier to understand, follow and engage with. Built on official legislative records, TexCivic aims to make government more accessible, transparent and approachable for everyone.",
  );
  await expect(page.locator("main header p").nth(1).getByRole("link", { name: "Rocky Sahoo" })).toHaveAttribute("href", "https://rockysahoo.space");
  const about = page.locator("#credits ~ p, section[aria-labelledby=credits] p").first();
  await expect(about).toHaveText(/^Rocky Sahoo\. Product design, user experience, visual identity and development of TexCivic\.$/);
  await expect(about.getByRole("link", { name: "Rocky Sahoo" })).toHaveAttribute("href", "https://rockysahoo.space");
});
