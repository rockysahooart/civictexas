import { expect, test } from "@playwright/test";

// Permanent rule (docs/design-system.md "Wide editorial layout"): desktop and
// wider screens use the whole editorial grid. Outer margins grow with the
// screen (64px at 1440 → 120px from 2560; content capped at 3200px), the header,
// page content and footer share one left edge, no page leaves its right-hand
// columns empty by accident, and nothing overflows. Phones are unchanged.
const PAGES = ["/", "/bills", "/bills/89R/HB2", "/bills/90R/HB1353", "/legislature", "/calendar", "/transparency", "/about"];
const FRAMES: [number, number][] = [
  // [viewport width, expected left edge of content]
  [1280, 64],
  [1440, 64],
  [1920, 88],
  [2560, 120],
  [3440, 120 + (3440 - 3200) / 2],
];

for (const [width, left] of FRAMES) {
  test(`wide frame at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    for (const path of PAGES) {
      await page.goto(path, { waitUntil: "networkidle" });
      const m = await page.evaluate(() => {
        const main = document.querySelector("main")!;
        const cs = getComputedStyle(main);
        const r = main.getBoundingClientRect();
        const contentLeft = r.left + parseFloat(cs.paddingLeft);
        const contentRight = r.right - parseFloat(cs.paddingRight);
        const wordmark = document.querySelector("header.masthead a")!.getBoundingClientRect().left;
        const footer = document.querySelector("footer > div")!;
        const footerLeft = footer.getBoundingClientRect().left + parseFloat(getComputedStyle(footer).paddingLeft);
        // The furthest right anything visible is painted: text, a fill, a rule or a graphic
        // (layout wrappers don't count, so an empty column can't hide behind one).
        let reach = 0;
        for (const el of main.querySelectorAll("*")) {
          const b = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          if (b.width === 0 || b.height === 0 || cs.visibility === "hidden") continue;
          const painted =
            [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) ||
            cs.backgroundColor !== "rgba(0, 0, 0, 0)" ||
            ["Top", "Right", "Bottom", "Left"].some((d) => parseFloat(cs.getPropertyValue(`border-${d.toLowerCase()}-width`)) > 0 && cs.getPropertyValue(`border-${d.toLowerCase()}-style`) !== "none") ||
            ["svg", "img", "input", "select", "table"].includes(el.tagName.toLowerCase());
          if (painted) reach = Math.max(reach, b.right);
        }
        return { contentLeft, contentRight, wordmark, footerLeft, reach, overflow: document.documentElement.scrollWidth - innerWidth };
      });
      expect(Math.round(m.contentLeft), `${path} left margin`).toBe(left);
      expect(Math.round(m.wordmark), `${path} header aligns`).toBe(left);
      expect(Math.round(m.footerLeft), `${path} footer aligns`).toBe(left);
      expect(m.overflow, `${path} overflow`).toBeLessThanOrEqual(0);
      expect(m.contentRight - m.reach, `${path} leaves its right-hand columns empty`).toBeLessThanOrEqual(2);
    }
  });
}

test("ultrawide compositions: the bills two to a row, the featured story over two columns, parallel chambers, asymmetric questions", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  // Bills appear only once something is chosen.
  await page.addInitScript(() => localStorage.setItem("texcivic.edition.v2", JSON.stringify({ choices: ["renter"], remember: true })));
  await page.goto("/#your-edition");
  await expect(page.locator("#texas article").first()).toBeVisible();
  await page.locator("#your-edition").getByRole("button", { name: /^View \d[\d,]* relevant bills?$/ }).click();
  await expect(page.locator(".discover__results .preview").first()).toBeVisible();
  const first = (await page.locator(".discover__results .preview").nth(0).boundingBox())!;
  const second = (await page.locator(".discover__results .preview").nth(1).boundingBox())!;
  expect(second.x).toBeGreaterThan(first.x + first.width);
  const lead = (await page.locator("#texas .edition__lead").first().boundingBox())!;
  const brief = (await page.locator("#texas .edition__briefs .edition__brief").first().boundingBox())!;
  expect(brief.y, "the stories sit under the featured story").toBeGreaterThan(lead.y + lead.height - 1);

  await page.goto("/legislature");
  await expect(page.locator("#senate")).toBeVisible();
  const house = (await page.locator("#house").boundingBox())!;
  const senate = (await page.locator("#senate").boundingBox())!;
  expect(Math.abs(house.y - senate.y)).toBeLessThanOrEqual(1);

  await page.goto("/bills/89R/HB2");
  // The record streams in after the loading state; measure once it has.
  await expect(page.locator("#meaning-heading")).toBeVisible();
  for (const id of ["meaning", "status", "impact", "involved"]) {
    const heading = (await page.locator(`#${id}-heading`).boundingBox())!;
    const body = (await page.locator(`#${id} .doc-section__body`).boundingBox())!;
    expect(Math.round(heading.x), id).toBe(88);
    expect(body.x, `${id} answer sits beside its heading`).toBeGreaterThan(heading.x + 300);
  }
});

test("phones keep the A02 mobile frame", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/bills/89R/HB2");
  await expect(page.locator("#meaning-heading")).toBeVisible();
  const heading = (await page.locator("#meaning-heading").boundingBox())!;
  const body = (await page.locator("#meaning .doc-section__body").boundingBox())!;
  expect(Math.round(heading.x)).toBe(20);
  expect(Math.round(body.x)).toBe(20);
  expect(body.y).toBeGreaterThan(heading.y);
});

// One 12-column grid on desktop and wider (docs/design-system.md "Grid anatomy and baseline"): the choices, the reading area,
// bills, each story and every width-limited text block start and end on the grid's column lines, and reading text
// keeps about 45-75 characters a line.
for (const width of [1024, 1280, 1440, 1920, 2560, 3440]) {
  test(`one 12-column grid at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.addInitScript(() => localStorage.setItem("texcivic.edition.v2", JSON.stringify({ choices: ["renter", "teacher"], remember: true })));
    // The front page in stage 3 (by stage 2's action), the remembered choices' bills beside the categories.
    for (const path of ["/#your-edition", "/bills/89R/HB2", "/bills/90R/HB1359", "/transparency", "/about", "/calendar"]) {
      await page.goto(path, { waitUntil: "networkidle" });
      if (path === "/#your-edition") {
        await expect(page.locator("#texas .edition__lead")).toBeVisible();
        await page.locator("#your-edition").getByRole("button", { name: /^View \d[\d,]* relevant bills?$/ }).click();
        await expect(page.locator(".discover__results .preview").first()).toBeVisible();
      }
      const r = await page.evaluate(() => {
        const main = document.querySelector("main")!;
        const cs = getComputedStyle(main);
        const box = main.getBoundingClientRect();
        const left = box.left + parseFloat(cs.paddingLeft);
        const w = box.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        const probe = document.createElement("div");
        probe.style.width = "var(--grid-gap)";
        main.append(probe);
        const gap = probe.getBoundingClientRect().width;
        probe.remove();
        const col = (w - 11 * gap) / 12;
        const lines = [...Array(13).keys()].flatMap((i) => [left + i * (col + gap), left + i * col + (i - 1) * gap]);
        const on = (x: number) => lines.some((l) => Math.abs(l - x) <= 1.5);
        const off: string[] = [];
        const name = (el: Element) => `${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 2).join(".")} "${(el.textContent ?? "").trim().slice(0, 30)}"`;
        const shown = (el: Element) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== "hidden";
        for (const el of document.querySelectorAll(".discover__cat-head, .discover__results, .split__aside, .split__main, .edition__lead, .edition__brief, .calx__next, .calx__filters, .calx__month, .calx__agenda, .calx__key")) {
          if (!shown(el)) continue;
          const b = el.getBoundingClientRect();
          if (!on(b.left) || !on(b.right)) off.push(`${name(el)} ${Math.round(b.left)}-${Math.round(b.right)}`);
        }
        // Text held to a reading or title width ends on a column line.
        const chars: number[] = [];
        for (const el of main.querySelectorAll(".measure, .type-lede, h1")) {
          if (!shown(el)) continue;
          // Inside a story card or a By topic card the card's edges are the column lines; its text is padded in.
          if (el.closest(".edition__lead > .story, .edition__brief > .story, .story-columns .story, .theme")) continue;
          const max = parseFloat(getComputedStyle(el).maxWidth);
          const b = el.getBoundingClientRect();
          if (!max || Math.abs(b.width - max) > 1) continue;
          if (!on(b.left) || !on(b.right)) off.push(`${name(el)} ${Math.round(b.left)}-${Math.round(b.right)}`);
          if (el.matches(".measure") && getComputedStyle(el).fontSize === "16px") chars.push(b.width / 7.6);
        }
        return { off, chars };
      });
      expect(r.off, `${path}: off the column lines`).toEqual([]);
      for (const c of r.chars) {
        expect(c, `${path}: characters a line`).toBeGreaterThanOrEqual(45);
        expect(c, `${path}: characters a line`).toBeLessThanOrEqual(78);
      }
    }
  });
}

// Negative space as structure (docs/design-system.md "Negative space"): from desktop up, each step of the spacing
// scale is further apart than the last, in whole 4px baseline units, so space alone says what belongs together. The
// space between story cards is the grid's own gutter, the same across and down.
for (const width of [1440, 1920, 2560, 3440]) {
  test(`negative space at ${width}px: story lines < heading to stories < story to story (the gutter) < section to section`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    await expect(page.locator("#texas .edition__lead")).toBeVisible();
    const s = await page.evaluate(() => {
      const px = (el: Element | null, prop: "rowGap" | "columnGap" | "marginTop") => parseFloat(getComputedStyle(el!)[prop]);
      // Lines of one story: the relevance panel's label to its list, the --space-line step.
      const who = document.querySelector("#texas .edition__briefs .story__who")!;
      return {
        line: px(who.children[1], "marginTop"),
        heading: px(document.querySelector("#texas .split__main"), "rowGap"),
        story: px(document.querySelector("#texas .edition__briefs"), "rowGap"),
        across: px(document.querySelector("#texas .edition__briefs"), "columnGap"),
        group: px(document.querySelector("#texas"), "marginTop"),
      };
    });
    expect(s.line).toBeLessThan(s.heading);
    expect(s.heading).toBeLessThan(s.story);
    expect(s.story).toBe(s.across);
    expect(s.story).toBeLessThan(s.group);
    for (const v of Object.values(s)) expect(v % 4, JSON.stringify(s)).toBe(0);
  });
}

// Story cards are the grid made visible: every card's edges are column lines of the reading area, every card has
// the same padding, and exactly two columns: the featured card across both, every other card in one.
for (const width of [1024, 1280, 1440, 1600, 1920, 2560, 3440]) {
  test(`story cards on the column lines at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    await expect(page.locator("#texas .edition__lead")).toBeVisible();
    const r = await page.evaluate(() => {
      const results = document.querySelector("#texas .split__main")!.getBoundingClientRect();
      const gap = parseFloat(getComputedStyle(document.querySelector("#texas .edition__briefs")!).columnGap);
      const n = 8;
      const col = (results.width - (n - 1) * gap) / n;
      const cards = [...document.querySelectorAll("#texas .edition__lead > .story, #texas .edition__brief > .story")];
      return {
        cards: cards.map((c) => {
          const b = c.getBoundingClientRect();
          const cs = getComputedStyle(c);
          return {
            start: (b.left - results.left) / (col + gap),
            span: (b.width + gap) / (col + gap),
            pad: [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft],
            surface: cs.backgroundColor,
            shadow: cs.boxShadow,
            border: cs.borderTopWidth,
            radius: parseFloat(cs.borderTopLeftRadius),
          };
        }),
        page: getComputedStyle(document.body).backgroundColor,
      };
    });
    expect(r.cards.length).toBeGreaterThan(3);
    const pad = r.cards[0].pad;
    for (const c of r.cards) {
      const tol = 1 / 40; // under a pixel, in columns
      expect(Math.abs(c.start - Math.round(c.start)), JSON.stringify(c)).toBeLessThan(tol);
      expect(Math.abs(c.span - Math.round(c.span)), JSON.stringify(c)).toBeLessThan(tol);
      expect(c.pad).toEqual(pad);
      expect(c.surface).not.toBe(r.page);
      expect(c.shadow).toBe("none");
      expect(c.border).toBe("0px");
      expect(c.radius).toBe(16);
    }
    // Exactly two columns of stories at every desktop width: the featured story across all 8 columns of the reading
    // area, every other story 4, starting on its first or fifth column.
    expect(Math.round(r.cards[0].span)).toBe(8);
    expect(Math.round(r.cards[0].start)).toBe(0);
    for (const c of r.cards.slice(1)) {
      expect(Math.round(c.span), JSON.stringify(c)).toBe(4);
      expect([0, 4]).toContain(Math.round(c.start));
    }
  });
}
