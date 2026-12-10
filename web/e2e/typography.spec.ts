import { expect, test } from "@playwright/test";

// Inter for everything, Source Serif 4 for the Legislature's own words (official
// captions and bill text), IBM Plex Mono for the core navigation tabs only, and the
// reader's system Helvetica, bold, for the page title. The first three are
// self-hosted and must actually load; Helvetica is never downloaded.
const NAV = ".folder-tab, .folder-bar__current, .folder-bar__tab";
for (const path of ["/", "/bills", "/bills/89R/HB2", "/legislature", "/calendar", "/transparency", "/about"]) {
  test(`${path}: only the brand faces load and are applied`, async ({ page }) => {
    const fontRequests: string[] = [];
    page.on("request", (r) => {
      if (r.resourceType() === "font") fontRequests.push(r.url());
    });
    // A bill page streams its record in after a loading state: wait for it, so its captions are on the page.
    await page.goto(path, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    // Faces use font-display: swap, so a face first needed after the initial layout
    // (the serif captions) can still be loading when fonts.ready resolves. Wait for it.
    if (await page.locator(".type-caption:visible, .type-official:visible").count()) {
      await page.waitForFunction(() => [...document.fonts].some((f) => /serif/i.test(f.family) && f.status === "loaded"), null, { timeout: 10_000 });
    }
    const result = await page.evaluate((nav) => {
      const loaded = [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/['"]/g, ""));
      const family = (el: Element | null) => (el ? getComputedStyle(el).fontFamily : "");
      return {
        loaded,
        body: family(document.body),
        h1: family(document.querySelector("main :is(.type-display, .type-title)")),
        meta: family(document.querySelector(".meta, .type-label")),
        official: family(document.querySelector(".type-caption, .type-official")),
        families: [
          ...new Set(
            [...document.querySelectorAll("body *")]
              .filter((el) => !el.closest(nav) && !el.closest(".type-display, .type-title"))
              .map((el) => getComputedStyle(el).fontFamily.split(",")[0].trim()),
          ),
        ],
        tabs: [...document.querySelectorAll(nav)].map((el) => getComputedStyle(el).fontFamily),
      };
    }, NAV);
    // next/font/local names the faces after their variables: "sans" and "serif".
    expect(result.loaded.some((f) => /sans/i.test(f))).toBe(true);
    expect(result.body).toMatch(/sans/i);
    if (result.h1) expect(result.h1).toMatch(/^"?Helvetica Neue"?, Helvetica, Arial/);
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
    // The core navigation tabs, and only they, are set in the monospace face.
    expect(result.tabs.length, `navigation tabs on ${path}`).toBeGreaterThan(0);
    for (const f of result.tabs) expect(f).toMatch(/mono/i);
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
  await expect(page.locator("footer")).toContainText("Designed and built by Rocky Sahoo");
  await page.goto("/about");
  await expect(page.locator("main header p").first()).toHaveText(
    "TexCivic explains bills in the Texas Legislature in plain language and shows which ones are relevant to you. It’s independent and nonpartisan, and every fact comes from the official record. It was designed and built by Rocky Sahoo.",
  );
  await expect(page.locator("main header p").first().getByRole("link", { name: "Rocky Sahoo" })).toHaveAttribute("href", "https://rockysahoo.space");
  const about = page.locator("#credits ~ p, section[aria-labelledby=credits] p").first();
  await expect(about).toHaveText(/^Rocky Sahoo\. Product design, user experience, visual identity and development of TexCivic\.$/);
  await expect(about.getByRole("link", { name: "Rocky Sahoo" })).toHaveAttribute("href", "https://rockysahoo.space");
});

// Three sizes on every page (docs/design-system.md#type): display 60, heading 24, body 16 (below 768px the display
// role is set at 40, so a title's longest word fits a phone; from 1440px at 72). They are rem tokens, so they follow the reader's
// browser text size: at a 20px root the same sizes appear scaled by 1.25. Two weights: 400 and 500. Chart marks
// drawn in SVG viewBox units are graphics, not text styles, and are left out.
const TYPE_SCALE = [60, 24, 16];
const displayAt = (width: number) => (width < 768 ? 40 : width < 1440 ? 60 : 72);
for (const path of ["/", "/bills", "/bills/89R/HB2", "/legislature", "/calendar", "/transparency", "/about", "/awaiting-impact-analysis"]) {
  test(`${path}: text uses only the three sizes and two weights, and scales with the browser text size`, async ({ page }) => {
    for (const root of [16, 20]) {
      await page.goto(path);
      if (root !== 16) await page.evaluate((r) => (document.documentElement.style.fontSize = `${r}px`), root);
      await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
      const scale = [displayAt(page.viewportSize()!.width), ...TYPE_SCALE.slice(1)];
      const display = `${(scale[0] * root) / 16}px`;
      // The front page's typed headline is the one title set larger: the display size enlarged by 25% from tablets
      // (the owner's choice, Dec 9, 2026). On phones it keeps the display size.
      const front = path === "/" && page.viewportSize()!.width >= 768 ? `${(scale[0] * 1.25 * root) / 16}px` : null;
      const seen = await page.evaluate((display) => {
        const sizes = new Set<string>();
        const weights = new Set<string>();
        const large: string[] = [];
        for (const el of document.querySelectorAll("body *")) {
          if (el.closest("svg, nextjs-portal")) continue;
          const text = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
          if (!text && !el.matches("input, select, textarea, button")) continue;
          const cs = getComputedStyle(el);
          if (cs.display === "none") continue;
          sizes.add(cs.fontSize);
          // The page title is the one line set in Helvetica Bold (700); it is checked on its own below. A bill's title
          // (600) and its description and record (300) are checked where they are set.
          if (cs.fontWeight === "600" && el.closest(".type-headline, .bill-entry__title")) continue;
          if (cs.fontWeight === "300" && el.closest(".preview__why, .preview__status, .story__deck, .story__who, .why-for-you, .story__status, .bill-entry__meta")) continue;
          if (!el.closest(".type-display, .type-title")) weights.add(cs.fontWeight);
          if (cs.fontSize === display && !el.closest("h1")) large.push(`${el.tagName}.${el.className}`);
        }
        return { sizes: [...sizes], weights: [...weights], large };
      }, display);
      const allowed = scale.map((px) => `${(px * root) / 16}px`);
      if (front) {
        expect(await page.locator("#front").evaluate((el) => getComputedStyle(el).fontSize)).toBe(front);
        allowed[0] = front;
      }
      for (const s of seen.sizes) expect(allowed, `${path} at a ${root}px root`).toContain(s);
      for (const w of seen.weights) expect(["400", "500"], path).toContain(w);
      expect(await page.locator("main h1").first().evaluate((el) => getComputedStyle(el).fontWeight), path).toBe("700");
      expect(seen.sizes, path).toContain(allowed[2]); // reading size is present
      expect(seen.sizes, path).toContain(allowed[0]); // every page has its display-size title
      expect(seen.large, `${path}: the display size is for the page title only`).toEqual([]);
    }
  });
}

// Heading weights follow the outline (docs/design-system.md, "Heading weights"): every h2 is a primary section heading
// in medium, and each heading's weight differs from its parent heading's (the nearest heading before it at a higher
// level), so a section and its subsections never look alike. The weight is read from the heading's first text, where
// it renders. Weights never depend on the width, so the outline is checked on a phone, a desktop and an ultrawide.
for (const path of ["/", "/bills", "/bills/89R/HB2", "/bills/90R/HB1372", "/legislature", "/calendar", "/transparency", "/about", "/awaiting-impact-analysis"]) {
  test(`${path}: heading weights alternate down the outline at every width`, async ({ page }) => {
    for (const width of [390, 1440, 2560]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await page.locator("main h1").first().waitFor();
      const headings = await page.evaluate(() => {
        const firstText = (h: Element) => {
          const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
          for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.textContent!.trim()) return n.parentElement!;
          return h;
        };
        return [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")]
          .filter((h) => h.getClientRects().length && !h.closest("nextjs-portal"))
          .map((h) => ({
            level: Number(h.tagName[1]),
            // A bill's title is an entry in a list, not a section: semibold under any heading (the owner's choice, Dec 9,
            // 2026), told from a section heading by its place and wording.
            entry: h.classList.contains("type-headline"),
            weight: getComputedStyle(firstText(h)).fontWeight,
            text: h.textContent!.trim().replace(/\s+/g, " ").slice(0, 40),
          }));
      });
      const at = `${path} at ${width}px`;
      expect(headings.length, at).toBeGreaterThan(1);
      for (const h of headings.filter((h) => h.level === 2)) expect(h.weight, `${at}: "${h.text}" is a primary section heading`).toBe("500");
      headings.forEach((h, i) => {
        if (h.entry) return expect(h.weight, `${at}: the bill title "${h.text}"`).toBe("600");
        const parent = headings.slice(0, i).findLast((p) => p.level < h.level && !p.entry);
        if (parent) expect(h.weight, `${at}: "${h.text}" (h${h.level}) under "${parent.text}" (h${parent.level})`).not.toBe(parent.weight);
      });
    }
  });
}

// Every bill card sets its headline, summary, relevance, record and actions alike: 24/32 semibold headlines, 16/24
// for the rest, whether the card is featured, standard or compact. Cards differ by span and sections, never by type.
// The title is semibold; the description and the record are light, "As someone who…" and the bill's number included
// (the owner's choice, Dec 9, 2026).
for (const width of [390, 1024, 1440, 1920, 2560]) {
  test(`${width}px: every bill card uses the same type for the same part`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.locator("#texas article.story").first()).toBeVisible();
    const parts = await page.evaluate(() => {
      const pick = (el: Element | null) => {
        if (!el) return null;
        const cs = getComputedStyle(el);
        return `${cs.fontFamily.split(",")[0]} ${cs.fontSize}/${cs.lineHeight} ${cs.fontWeight}`;
      };
      return [...document.querySelectorAll("article.story")]
        .filter((a) => a.getClientRects().length)
        .map((a) => ({
          size: [...a.classList].find((c) => c.startsWith("story--")),
          headline: pick(a.querySelector(":scope > :is(h2, h3, h4)")),
          deck: pick(a.querySelector(".story__deck")),
          id: pick(a.querySelector(".story__id")),
          read: pick(a.querySelector(".story__read")),
          more: pick(a.querySelector(".story__more > summary")),
        }));
    });
    expect(parts.length).toBeGreaterThan(3);
    expect(new Set(parts.map((p) => p.size)).size, "featured and other formats are both on the page").toBeGreaterThan(1);
    for (const key of ["headline", "deck", "id", "read", "more"] as const) {
      const values = new Set(parts.map((p) => p[key]).filter(Boolean));
      expect([...values], key).toHaveLength(1);
    }
    expect(parts[0].headline).toMatch(/ 24px\/32px 600$/);
    expect(parts[0].id).toMatch(/ 16px\/24px 300$/);
    expect(parts[0].read).toMatch(/ 16px\/24px 500$/);
  });
}

// For you's previews: a semibold title over a light reason, its "As someone who…" included, and a light record line
// in secondary ink; the same at every width. All bills' entries: a semibold title over a light record.
for (const width of [390, 1440, 3440]) {
  test(`${width}px: a For you preview's title is semibold over a light description and record`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => localStorage.setItem("texcivic.edition.v2", JSON.stringify({ choices: ["renter"], remember: true })));
    await page.goto("/#your-edition");
    // Where the bills wait behind an action, take it.
    const view = page.getByRole("button", { name: /^View \d[\d,]* relevant bills?$/ });
    if (await view.isVisible().catch(() => false)) await view.click();
    const preview = page.locator(".discover__results .preview").first();
    await expect(preview).toBeVisible();
    const w = (sel: string) => preview.locator(sel).first().evaluate((el) => getComputedStyle(el).fontWeight);
    expect(await w("h4")).toBe("600");
    expect(await w(".preview__why")).toBe("300");
    expect(await w(".preview__for")).toBe("300");
    expect(await w(".preview__status")).toBe("300");
    const ink = (sel: string) => preview.locator(sel).first().evaluate((el) => getComputedStyle(el).color);
    expect(await ink(".preview__status")).not.toBe(await ink("h4"));
  });
}

test("phones: the display role steps down to 40px so titles fit; the rest of the scale is unchanged", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const path of ["/", "/legislature", "/calendar"]) {
    await page.goto(path);
    const h1 = page.locator("main h1").first();
    expect(await h1.evaluate((el) => getComputedStyle(el).fontSize)).toBe("40px");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  }
});

test("the logo mark sits beside the wordmark and is the favicon", async ({ page, request }) => {
  await page.goto("/");
  const home = page.getByRole("link", { name: /^TexCivic\s*, home/ });
  const mark = home.locator("svg");
  await expect(mark).toHaveAttribute("aria-hidden", "true");
  const box = (await mark.boundingBox())!;
  expect(box.height).toBe(28);
  expect(box.width).toBeGreaterThan(box.height);
  const icon = await request.get("/icon.svg");
  expect(icon.status()).toBe(200);
  expect(await icon.text()).toContain("fill-rule=\"evenodd\"");
});

// Text inks (docs/design-system.md "Colour"): one cool grey family at one saturation. Titles and headers are near-black;
// body copy is dark grey, not black; secondary text is lighter. A heading may carry a deliberate colour of its own (a
// link's cobalt, a status, a muted label), but never the body grey, and reading text is never set in the heading ink.
const HEADING_INK = "rgb(22, 25, 29)"; // --ink-heading, #16191d
const BODY_INK = "rgb(81, 90, 103)"; // --ink, #515a67
for (const path of ["/", "/bills", "/bills/89R/HB2", "/legislature", "/calendar", "/transparency", "/about", "/awaiting-impact-analysis"]) {
  test(`${path}: titles and headers are near-black, body copy dark grey`, async ({ page }) => {
    await page.goto(path);
    // Pages stream in behind a "Loading…" status; read the colours once the page title has arrived.
    await page.locator("main h1").first().waitFor();
    const r = await page.evaluate(() => {
      const own = (el: Element) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
      const color = (el: Element) => getComputedStyle(el).color;
      return {
        body: color(document.body),
        h1: color(document.querySelector("h1")!),
        headings: [...document.querySelectorAll(":is(main, h1) :is(h1, h2, h3, h4, h5, h6), h1")].filter(own).map((el) => `${color(el)} ${el.textContent!.trim().slice(0, 30)}`),
        // Reading text: paragraphs at the body size (an official caption at the heading size is a header).
        paragraphs: [...document.querySelectorAll("main p")]
          .filter((el) => own(el) && !el.closest("h1, h2, h3, h4, h5, h6") && parseFloat(getComputedStyle(el).fontSize) < 24).map((el) => `${color(el)} ${el.textContent!.trim().slice(0, 30)}`),
      };
    });
    expect(r.body).toBe(BODY_INK);
    expect(r.h1).toBe(HEADING_INK);
    expect(r.headings.filter((h) => h.startsWith(BODY_INK)), `${path}: headings in body grey`).toEqual([]);
    expect(r.paragraphs.filter((p) => p.startsWith(HEADING_INK)), `${path}: reading text in heading ink`).toEqual([]);
    expect(r.paragraphs.some((p) => p.startsWith(BODY_INK)), `${path}: body copy present`).toBe(true);
  });
}


for (const width of [390, 1440]) {
  test(`${width}px: All bills' entries set a semibold title over a light record`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/bills?q=landlord");
    const entry = page.locator("li:has(> .bill-entry__title)").first();
    await expect(entry).toBeVisible();
    expect(await entry.locator(".bill-entry__title").evaluate((el) => getComputedStyle(el).fontWeight)).toBe("600");
    expect(await entry.locator(".bill-entry__meta").evaluate((el) => getComputedStyle(el).fontWeight)).toBe("300");
  });
}
