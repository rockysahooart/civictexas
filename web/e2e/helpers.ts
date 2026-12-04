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
