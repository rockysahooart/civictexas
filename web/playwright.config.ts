import { defineConfig } from "@playwright/test";

// Browser tests run against a running server; they never start one or touch a
// database themselves. See docs/design-system.md, "Testing".
//   E2E_BASE_URL         read-only app (default http://localhost:3400)
//   E2E_UNAVAILABLE_URL  app started with an unreachable DATABASE_URL (optional)
//   E2E_WRITE_URL        app on a disposable local database, for report submissions (optional)
// Uses the installed Chrome (channel "chrome"), so no browser download is needed.
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3400";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: true,
  workers: 4,
  reporter: [["list"]],
  use: {
    baseURL,
    channel: "chrome",
    trace: "off",
    // Every test starts as a visitor who has already arrived, so the first-arrival loader (lib/entry-loader.ts)
    // never covers the page under test. e2e/entry-loader.spec.ts starts with no cookies to test the loader itself.
    storageState: {
      cookies: [
        { name: "ct_entered", value: "1", domain: new URL(baseURL).hostname, path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" },
      ],
      origins: [],
    },
  },
});
