import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { FolderBar, FolderTabs } from "@/components/a02/folder-tabs";
import { GridOverlay } from "@/components/dev/grid-overlay";
import { FreshnessChip } from "@/components/a02/freshness-chip";
import { EntryLoader } from "@/components/entry/entry-loader";
import { ConnectionNotice } from "@/components/help/connection-notice";
import { HelpToggle } from "@/components/help/help-toggle";
import { LogoMark } from "@/components/brand/logo-mark";
import { BRAND, CREDIT, OFFICIAL_SITE, TRANSPARENCY } from "@/config/brand";
import { SKIP_INTRO_COOKIE, skipsIntro } from "@/lib/entry-loader";
import { HELP_COOKIE, parseHelpPreference } from "@/lib/help/preference";
import "./globals.css";

// Two typefaces (docs/design-system.md#type), self-hosted from src/fonts (SIL Open
// Font License; no request leaves the site). Inter is the system face: wordmark,
// headlines, body, navigation, controls, labels, identifiers, dates and figures.
// Source Serif 4 sets only the Legislature's own words: official captions, the
// official bill text and passages quoted from it. IBM Plex Mono is used for one thing only: the five
// navigation tabs (For you, All bills, Legislature, Calendar, About). Page titles use the reader's own Helvetica.
const sans = localFont({
  src: [
    { path: "../fonts/inter-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/inter-latin-400-italic.woff2", weight: "400", style: "italic" },
    { path: "../fonts/inter-latin-500-normal.woff2", weight: "500", style: "normal" },
  ],
  display: "swap",
  variable: "--font-sans-face",
  fallback: ["Helvetica Neue", "Arial", "sans-serif"],
});
const serif = localFont({
  src: [
    { path: "../fonts/source-serif-4-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/source-serif-4-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
  display: "swap",
  variable: "--font-serif-face",
  fallback: ["Georgia", "Times New Roman", "serif"],
});

const mono = localFont({
  src: [
    { path: "../fonts/ibm-plex-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
  ],
  display: "swap",
  variable: "--font-mono-face",
  fallback: ["Menlo", "Consolas", "monospace"],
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

export const viewport: Viewport = { themeColor: "#fafaf8", width: "device-width", initialScale: 1 };


export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const jar = await cookies();
  const help = parseHelpPreference(jar.get(HELP_COOKIE)?.value);
  // The filing-cabinet loader, on every full page load (lib/entry-loader.ts).
  const skipIntro = skipsIntro(jar.get(SKIP_INTRO_COOKIE)?.value);
  return (
    <html lang="en" data-help={help} className={`${sans.variable} ${serif.variable} ${mono.variable}`}>
      <body className="flex min-h-screen flex-col antialiased">
        {!skipIntro && <EntryLoader />}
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
              <LogoMark className="h-7 w-auto shrink-0 text-ink" />
              {/* Below 360px the mark stands alone so Help Mode stays on its line; the name is still read out. */}
              <span className="wordmark truncate max-[22.49rem]:sr-only">
                {BRAND.name}
                <span className="sr-only">, home</span>
              </span>
            </Link>
            <div className="ml-auto flex min-w-0 items-center gap-3">
              <div className="hidden xl:block">
                <Suspense fallback={null}>
                  <FreshnessChip />
                </Suspense>
              </div>
              <Link href="/bills#search" className="link hidden min-h-11 items-center text-body sm:inline-flex">
                Search
              </Link>
              <HelpToggle initial={help} />
            </div>
          </div>
        </header>
        <FolderTabs />
        <FolderBar />
        {/* The Help Mode status line, repeating the switch's state in words. */}
        <div className="help-only help-strip">
          <p className="mx-auto grid max-w-[var(--page-max)] grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 px-[var(--page-inline)] py-2">
            <span className="font-medium">Help Mode is on.</span>
            <span>
              Short explanations appear <span className="lg:hidden">under</span>
              <span className="hidden lg:inline">beside</span> terms and records.
            </span>
          </p>
        </div>
        {process.env.NODE_ENV === "development" && <GridOverlay />}
        <main id="main" className="mx-auto min-h-[100svh] w-full max-w-[var(--page-max)] flex-1 px-[var(--page-inline)] pt-[var(--page-top)] pb-[var(--page-bottom)]">
          {children}
        </main>
        {/* Footer: the folder band under an ink rule. Who runs the site, where the record comes from, and the
            pages about how it works. */}
        <footer className="border-t border-ink bg-folder-band text-body text-ink-muted">
          <div className="mx-auto grid max-w-[var(--page-max)] gap-x-12 gap-y-6 px-[var(--page-inline)] pt-8 pb-10 md:grid-cols-2 lg:pt-10 lg:pb-12">
            <div className="space-y-2">
              <p className="font-medium text-ink">{BRAND.name} is independent and nonpartisan.</p>
              <p className="max-w-[var(--measure)]">
                It isn’t part of the State of Texas, the Legislature, any government agency or any political party.
                Nothing here is legal advice.
              </p>
              <nav aria-label="About this site">
                <ul className="flex flex-wrap gap-x-6 text-ink">
                  <li>
                    <Link href="/about" className="link inline-flex min-h-11 items-center">
                      About
                    </Link>
                  </li>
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
                      Report a mistake
                    </Link>
                  </li>
                </ul>
              </nav>
            </div>
            <div className="space-y-2">
              <p className="font-medium text-ink">Where the information comes from</p>
              <p>
                Bills, votes and history come from{" "}
                <a href={OFFICIAL_SITE.url} className="link text-ink">
                  {OFFICIAL_SITE.name}
                </a>{" "}
                and the Texas Legislative Council. The{" "}
                <a href={BRAND.repositoryUrl} className="link text-ink">
                  source code
                </a>{" "}
                is public.
              </p>
              <p>
                Designed and built by{" "}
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
