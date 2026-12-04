import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import Link from "next/link";
import { SiteNav } from "@/components/admin/site-nav";
import { MobileMenu } from "@/components/admin/mobile-menu";
import { ConnectionNotice } from "@/components/help/connection-notice";
import { HelpToggle } from "@/components/help/help-toggle";
import { BRAND, CREDIT, OFFICIAL_SITE, TRANSPARENCY } from "@/config/brand";
import { HELP_COOKIE, parseHelpPreference } from "@/lib/help/preference";
import "./globals.css";

// Exactly two typefaces, self-hosted from src/fonts (SIL Open Font License; no
// request leaves the site): Schibsted Grotesk for the wordmark, headlines, body,
// navigation, controls and summaries; IBM Plex Mono only for identifiers, dates,
// numbers, references and technical text. Weights 400–600 only. Each has a system
// fallback in globals.css. docs/design-system.md#type makes this permanent.
const grotesk = localFont({
  src: [
    { path: "../fonts/schibsted-grotesk-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/schibsted-grotesk-latin-400-italic.woff2", weight: "400", style: "italic" },
    { path: "../fonts/schibsted-grotesk-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/schibsted-grotesk-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  display: "swap",
  variable: "--font-grotesk-face",
  fallback: ["Helvetica Neue", "Arial", "sans-serif"],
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

const NAV = [
  { href: "/bills", label: "Legislation" },
  { href: "/legislature", label: "Legislature" },
  { href: TRANSPARENCY.path, label: "Sources" },
  { href: "/about", label: "About" },
];

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const help = parseHelpPreference((await cookies()).get(HELP_COOKIE)?.value);
  return (
    <html lang="en" data-help={help} className={`${grotesk.variable} ${mono.variable}`}>
      <body className="flex min-h-screen flex-col antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-ink focus:px-3 focus:py-2 focus:text-ink-inverse"
        >
          Skip to content
        </a>
        <ConnectionNotice />
        {/* Figma masthead: stays reachable while reading; when enlarged text makes it wrap, it scrolls with the page (.masthead). */}
        <header className="masthead z-30 border-b border-ink bg-surface">
          <div className="relative mx-auto flex min-h-[var(--masthead-h)] max-w-[var(--page-max)] flex-wrap items-center lg:h-[var(--masthead-h)] lg:flex-nowrap gap-3 px-[var(--page-inline)] sm:gap-6 lg:gap-8">
            <Link href="/" className="flex min-h-11 min-w-0 flex-col justify-center no-underline">
              <span className="flex items-baseline gap-3">
                <span className="wordmark truncate">
                  {BRAND.name}
                  <span className="sr-only">, home</span>
                </span>
                <span className="hidden font-meta text-[0.6875rem] font-medium tracking-[0.06em] text-ink-muted uppercase xl:inline">Independent · Nonpartisan</span>
              </span>
            </Link>
            <SiteNav items={NAV} className="ml-auto hidden lg:block" />
            <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2 lg:ml-0">
              <HelpToggle initial={help} />
              <MobileMenu items={NAV} />
            </div>
          </div>
        </header>
        {/* Figma: the Help Mode status line under the header, repeating the switch's state in words. */}
        <div className="help-only help-strip">
          <p className="mx-auto flex max-w-[var(--page-max)] flex-wrap items-baseline gap-x-3 gap-y-1 px-[var(--page-inline)] py-2">
            <span className="font-meta text-[0.6875rem] font-medium tracking-[0.06em] uppercase">Help Mode on</span>
            <span>
              Explanations appear <span className="lg:hidden">under</span>
              <span className="hidden lg:inline">beside</span> what they explain. The official record is unchanged.
            </span>
          </p>
        </div>
        <main id="main" className="mx-auto min-h-[100svh] w-full max-w-[var(--page-max)] flex-1 px-[var(--page-inline)] pt-[var(--page-top)] pb-[var(--page-bottom)]">
          {children}
        </main>
        <footer className="border-t border-ink text-xs leading-[1.45] text-ink-muted">
          <div className="mx-auto grid max-w-[var(--page-max)] gap-x-8 gap-y-[var(--space-line)] px-[var(--page-inline)] pt-5 pb-7 sm:grid-cols-[2fr_1fr]">
            <p className="max-w-prose">
              <span className="mb-[var(--space-line)] block font-meta text-[0.6875rem] font-medium tracking-[0.06em] uppercase">{BRAND.name} is independent and nonpartisan.</span> It is not affiliated with the State of Texas,
              the Texas Legislature, any government agency or any political party. Nothing here is legal advice.
            </p>
            <nav aria-label="Site information" className="sm:col-start-1">
              <ul className="flex flex-wrap gap-x-5">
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
            <div className="space-y-1 sm:col-start-2 sm:row-span-2 sm:row-start-1">
              <p className="text-ink-muted">Official source of record</p>
              <p>
                <a href={OFFICIAL_SITE.url} className="link">
                  {OFFICIAL_SITE.name}
                </a>{" "}
                · Texas Legislative Council
              </p>
              <p>
                <a href={BRAND.repositoryUrl} className="link">
                  Source code
                </a>
              </p>
              <p className="pt-3 text-ink-muted">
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
