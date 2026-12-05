import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { FolderBar, FolderTabs } from "@/components/a02/folder-tabs";
import { FreshnessChip } from "@/components/a02/freshness-chip";
import { ConnectionNotice } from "@/components/help/connection-notice";
import { HelpToggle } from "@/components/help/help-toggle";
import { BRAND, CREDIT, OFFICIAL_SITE, TRANSPARENCY } from "@/config/brand";
import { HELP_COOKIE, parseHelpPreference } from "@/lib/help/preference";
import "./globals.css";

// Figma's type system (docs/design-system.md#type), self-hosted from src/fonts
// (SIL Open Font License; no request leaves the site): Inter for the wordmark,
// headlines, body, navigation and controls; IBM Plex Mono for identifiers, dates,
// labels and references; Courier Prime only for status stamps and the official
// bill text. Each has a system fallback in globals.css.
const sans = localFont({
  src: [
    { path: "../fonts/inter-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/inter-latin-400-italic.woff2", weight: "400", style: "italic" },
    { path: "../fonts/inter-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/inter-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/inter-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  variable: "--font-sans-face",
  fallback: ["Helvetica Neue", "Arial", "sans-serif"],
});
const typewriter = localFont({
  src: [
    { path: "../fonts/courier-prime-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/courier-prime-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  variable: "--font-typewriter-face",
  fallback: ["Courier New", "monospace"],
});
const mono = localFont({
  src: [
    { path: "../fonts/ibm-plex-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/ibm-plex-mono-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/ibm-plex-mono-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  display: "swap",
  variable: "--font-mono-face",
  fallback: ["ui-monospace", "Menlo", "monospace"],
});

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.siteUrl),
  title: { default: `${BRAND.name}: Texas legislation from the official record`, template: `%s · ${BRAND.name}` },
  description: BRAND.description,
  applicationName: BRAND.name,
  openGraph: { type: "website", siteName: BRAND.name, locale: "en_US", description: BRAND.description },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#f3f0e7", width: "device-width", initialScale: 1 };


export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const help = parseHelpPreference((await cookies()).get(HELP_COOKIE)?.value);
  return (
    <html lang="en" data-help={help} className={`${sans.variable} ${typewriter.variable} ${mono.variable}`}>
      <body className="flex min-h-screen flex-col antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-ink focus:px-3 focus:py-2 focus:text-ink-inverse"
        >
          Skip to content
        </a>
        <ConnectionNotice />
        {/* A02 header (27:3110): registration mark and wordmark, the records-status
            chip, and Help Mode. It stays on screen while reading. */}
        <header className="masthead z-30 border-b border-ink bg-paper">
          <div className="mx-auto flex min-h-[calc(var(--masthead-h)-1px)] max-w-[var(--page-max)] flex-wrap items-center gap-x-4 gap-y-2 px-[var(--page-inline)] py-[0.6875rem] lg:py-3">
            <Link href="/" className="flex min-h-11 min-w-0 items-center gap-3 no-underline">
              <span aria-hidden="true" className="size-3 shrink-0 bg-accent" />
              <span className="wordmark truncate">
                {BRAND.name}
                <span className="sr-only">, home</span>
              </span>
              <span className="type-label hidden text-ink-muted lg:inline">Independent · Nonpartisan</span>
            </Link>
            <div className="ml-auto flex min-w-0 items-center gap-3">
              <div className="hidden xl:block">
                <Suspense fallback={null}>
                  <FreshnessChip />
                </Suspense>
              </div>
              <HelpToggle initial={help} />
            </div>
          </div>
        </header>
        <FolderTabs />
        <FolderBar />
        {/* The Help Mode status line, repeating the switch's state in words. */}
        <div className="help-only help-strip">
          <p className="mx-auto grid max-w-[var(--page-max)] grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 px-[var(--page-inline)] py-2">
            <span className="type-label">Help Mode on</span>
            <span>
              Explanations appear <span className="lg:hidden">under</span>
              <span className="hidden lg:inline">beside</span> what they explain. The official record is unchanged.
            </span>
          </p>
        </div>
        <main id="main" className="mx-auto min-h-[100svh] w-full max-w-[var(--page-max)] flex-1 px-[var(--page-inline)] pt-[var(--page-top)] pb-[var(--page-bottom)]">
          {children}
        </main>
        {/* A02 footer: the folder band, an ink rule, two columns of mono label and 12px text. */}
        <footer className="border-t border-ink bg-folder-band text-xs leading-[1.45] text-ink-muted">
          <div className="mx-auto grid max-w-[var(--page-max)] gap-x-12 gap-y-4 px-[var(--page-inline)] pt-6 pb-8 md:grid-cols-2 lg:pt-8 lg:pb-10">
            <div className="space-y-2">
              <p className="type-label text-ink-muted">{BRAND.name} is independent and nonpartisan.</p>
              <p className="max-w-[35rem]">
                It is not affiliated with the State of Texas, the Texas Legislature, any government agency or any
                political party. Nothing here is legal advice.
              </p>
              <nav aria-label="Site information">
                <ul className="flex flex-wrap gap-x-5 text-ink">
                  <li>
                    <Link href={TRANSPARENCY.path} className="link inline-flex min-h-11 items-center">
                      {TRANSPARENCY.label}
                    </Link>
                  </li>
                  <li>
                    <Link href={`${TRANSPARENCY.path}#privacy`} className="link inline-flex min-h-11 items-center">
                      Privacy
                    </Link>
                  </li>
                  <li>
                    <Link href={`${TRANSPARENCY.path}#corrections`} className="link inline-flex min-h-11 items-center">
                      Report an error
                    </Link>
                  </li>
                  <li>
                    <Link href="/about" className="link inline-flex min-h-11 min-w-11 items-center">
                      About
                    </Link>
                  </li>
                </ul>
              </nav>
            </div>
            <div className="space-y-2">
              <p className="type-label text-ink-muted">Official source of record</p>
              <p className="text-ink">
                <a href={OFFICIAL_SITE.url} className="link">
                  {OFFICIAL_SITE.name}
                </a>{" "}
                · Texas Legislative Council.{" "}
                <a href={BRAND.repositoryUrl} className="link">
                  Source code
                </a>
              </p>
              <p className="pt-2">
                Designed and developed by{" "}
                <a href={CREDIT.url} className="link text-ink">
                  {CREDIT.name}
                </a>
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
