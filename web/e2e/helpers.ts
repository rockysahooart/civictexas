import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";

const AXE = readFileSync(join(process.cwd(), "node_modules/axe-core/axe.min.js"), "utf8");

export const WIDTHS = [320, 360, 390, 430, 768, 1440, 1920] as const;

export const PAGES = [
  "/",
  "/bills",
  "/bills?q=school+finance",
  "/bills?session=89R&status=signed",
  "/bills?q=zzzqqqxx",
  "/bills/89R/HB2",
  "/bills/89R/SB1",
  "/bills/90R/HB101",
  "/bills/90R/HB1344",
  "/legislature",
  "/calendar",
  "/calendar?month=2027-03",
  "/calendar?view=past",
  "/transparency",
  "/about",
  "/bills/89R/HB9999",
  "/no-such-page",
] as const;

/** Collects console errors, page errors and React hydration warnings. */
export function watchConsole(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (msg) => {
    const text = msg.text();
    if (msg.type() === "error" || /hydrat|did not match/i.test(text)) {
      // A 404 document is expected on not-found pages; nothing else is.
      if (/Failed to load resource: the server responded with a status of 404/.test(text)) return;
      problems.push(`${msg.type()}: ${text}`);
    }
  });
  page.on("pageerror", (err) => problems.push(`pageerror: ${err.message}`));
  return problems;
}

export async function setHelp(page: Page, on: boolean) {
  await page.context().addCookies([{ name: "ct_help", value: on ? "on" : "off", url: page.url().startsWith("http") ? page.url() : "http://localhost" }]);
}

export async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

export async function axeViolations(page: Page): Promise<string[]> {
  await page.addScriptTag({ content: AXE });
  const result = await page.evaluate(async () => {
    // @ts-expect-error injected
    const r = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] });
    return r.violations.map((v: { id: string; nodes: { target: string[] }[] }) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`);
  });
  return result;
}

export async function expectNoProblems(problems: string[]) {
  expect(problems, problems.join("\n")).toEqual([]);
}

/**
 * Geometry problems in figures, measured in the browser: any painted SVG shape
 * (stroke included) reaching past its SVG's edge, an SVG or embedded frame
 * wider than its container, a baseline or divider crossing a seat mark, parts
 * of a figure (controls, diagram, legend, readout) overlapping each other, and
 * horizontal page overflow. Hidden elements and closed <details> are skipped.
 */
export async function graphicProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const scale = (el: SVGGraphicsElement) => (el.ownerSVGElement ?? (el as unknown as SVGSVGElement)).getScreenCTM()?.a ?? 1;
    const paints = (v: string) => !!v && v !== "none" && v !== "transparent" && !/rgba\([^)]*,\s*0\)$/.test(v);
    const shown = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && !el.closest("details:not([open])") && getComputedStyle(el).visibility !== "hidden";
    };
    const where = (el: Element) => el.closest("[id]")?.id ?? el.tagName;
    for (const svg of document.querySelectorAll<SVGSVGElement>("main svg")) {
      if (!shown(svg) || svg.ownerSVGElement) continue;
      const sr = svg.getBoundingClientRect();
      const box = svg.parentElement!.getBoundingClientRect();
      if (sr.right > box.right + 0.5 || sr.left < box.left - 0.5) out.push(`${where(svg)}: SVG wider than its container`);
      for (const el of svg.querySelectorAll<SVGGraphicsElement>("circle,ellipse,rect,line,polyline,polygon,path,text")) {
        if (el.closest("defs,pattern,clipPath,mask")) continue;
        const cs = getComputedStyle(el);
        if ((!paints(cs.fill) && !paints(cs.stroke)) || cs.display === "none") continue;
        const r = el.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        const s = paints(cs.stroke) ? (parseFloat(cs.strokeWidth) * scale(el)) / 2 : 0;
        const over = Math.max(sr.left - (r.left - s), r.right + s - sr.right, sr.top - (r.top - s), r.bottom + s - sr.bottom);
        if (over > 0.75) out.push(`${where(svg)}: ${el.tagName}${el.closest("[data-seat]") ? " (seat)" : ""} clipped by ${over.toFixed(1)}px`);
      }
      for (const line of svg.querySelectorAll<SVGLineElement>(":scope > line")) {
        const lr = line.getBoundingClientRect();
        const s = (parseFloat(getComputedStyle(line).strokeWidth) * scale(line)) / 2;
        const hit = [...svg.querySelectorAll(".seat-mark circle, [data-ring]")].some((c) => {
          const r = c.getBoundingClientRect();
          return r.bottom > lr.top - s && r.top < lr.bottom + s && r.right > lr.left && r.left < lr.right;
        });
        if (hit) out.push(`${where(svg)}: baseline crosses a seat`);
      }
    }
    for (const frame of document.querySelectorAll("main iframe")) {
      if (!shown(frame)) continue;
      const fr = frame.getBoundingClientRect();
      const box = frame.parentElement!.getBoundingClientRect();
      if (fr.right > box.right + 0.5) out.push(`${where(frame)}: frame wider than its container`);
    }
    for (const chart of new Set([...document.querySelectorAll("[data-viz-block]")].map((b) => b.parentElement!))) {
      // A sticky panel (the seat readout on phones) floats over the diagram by design.
      const blocks = [...chart.querySelectorAll(":scope > [data-viz-block]")]
        .filter((b) => shown(b) && getComputedStyle(b).position !== "sticky")
        .map((b) => b.getBoundingClientRect());
      for (let i = 1; i < blocks.length; i++)
        if (blocks[i].top < blocks[i - 1].bottom - 0.5) out.push(`${where(chart)}: figure parts overlap`);
    }
    const overflow = document.documentElement.scrollWidth - innerWidth;
    if (overflow > 0) out.push(`page overflows horizontally by ${overflow}px`);
    return [...new Set(out)];
  });
}
