import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { cookies } from "next/headers";
import Link from "next/link";
import { FolderTabs } from "@/components/admin/folder-tabs";
import { ConnectionNotice } from "@/components/help/connection-notice";
import { HelpToggle } from "@/components/help/help-toggle";
import { BRAND, OFFICIAL_SITE, TRANSPARENCY } from "@/config/brand";
import { HELP_COOKIE, parseHelpPreference } from "@/lib/help/preference";
import "./globals.css";

// Fonts are self-hosted by next/font at build time; no request goes to Google
// from the browser. Each face has a system fallback in globals.css.
// Exactly two families: IBM Plex Sans for reading and interface, IBM Plex Mono for
// identifiers, dates, references and typeset legislative text. Weights 400–600 only.
const plexSans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], display: "swap", variable: "--font-plex-sans-face" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], display: "swap", variable: "--font-plex-mono-face" });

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
    <html lang="en" data-help={help} className={`${plexSans.variable} ${plexMono.variable}`}>
      <body className="flex min-h-screen flex-col antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-ink focus:px-3 focus:py-2 focus:text-ink-inverse"
        >
          Skip to content
        </a>
        <ConnectionNotice />
        {/* The brand and Help Mode toggle stay reachable while reading; the folder tabs scroll away. */}
        <div className="sticky top-0 z-30 border-b border-rule bg-paper">
          <div className="mx-auto flex h-[var(--masthead-h)] max-w-[var(--page-max)] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2.5 no-underline">
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center border-2 border-ink font-meta text-[0.625rem] leading-none font-medium"
              >
                TX
              </span>
              <span className="min-w-0">
                <span className="block truncate text-lg leading-tight font-medium tracking-tight">{BRAND.name}</span>
                <span className="hidden text-xs text-ink-muted md:block">Independent · Nonpartisan</span>
              </span>
            </Link>
            <HelpToggle initial={help} />
          </div>
        </div>
        <header className="border-b-4 border-folder bg-paper pt-2">
          <div className="mx-auto max-w-[var(--page-max)] px-4 sm:px-6 lg:px-8">
            <FolderTabs items={NAV} />
          </div>
        </header>
        <main id="main" className="mx-auto min-h-[100svh] w-full max-w-[var(--page-max)] flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
          {children}
        </main>
        <footer className="border-t-2 border-ink bg-surface-sunken text-sm">
          <div className="mx-auto grid max-w-[var(--page-max)] gap-4 px-4 py-8 sm:grid-cols-[2fr_1fr] sm:px-6 lg:px-8">
            <p className="max-w-prose">
              <span className="font-medium">{BRAND.name} is independent and nonpartisan.</span> It is not affiliated with the State of Texas,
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
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
