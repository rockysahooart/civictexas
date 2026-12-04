import type { Metadata, Viewport } from "next";
import { Courier_Prime, IBM_Plex_Mono, Inter } from "next/font/google";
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
const grotesk = Inter({ subsets: ["latin"], display: "swap", variable: "--font-grotesk-face" });
const typewriter = Courier_Prime({ subsets: ["latin"], weight: ["400", "700"], display: "swap", variable: "--font-typewriter-face" });
const plex = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], display: "swap", variable: "--font-plex-face" });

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
  { href: "/bills", label: "Bills", code: "01" },
  { href: "/legislature", label: "Members", code: "02" },
  { href: TRANSPARENCY.path, label: "Sources", code: "03" },
  { href: "/about", label: "About", code: "04" },
];

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const help = parseHelpPreference((await cookies()).get(HELP_COOKIE)?.value);
  return (
    <html lang="en" data-help={help} className={`${grotesk.variable} ${typewriter.variable} ${plex.variable}`}>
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
          <div className="mx-auto flex h-[var(--masthead-h)] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
            <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2.5 no-underline">
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center border-2 border-ink font-meta text-[0.625rem] leading-none font-semibold"
              >
                TX
              </span>
              <span className="min-w-0">
                <span className="block truncate text-lg leading-tight font-bold tracking-tight">{BRAND.name}</span>
                <span className="hidden font-meta text-[0.6875rem] text-ink-muted md:block">
                  File {BRAND.fileCode} · Independent · Nonpartisan
                </span>
              </span>
            </Link>
            <HelpToggle initial={help} />
          </div>
        </div>
        <header className="border-b-4 border-folder bg-paper pt-2">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <FolderTabs items={NAV} />
          </div>
        </header>
        <main id="main" className="mx-auto min-h-[100svh] w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
          {children}
        </main>
        <footer className="border-t-2 border-ink bg-surface-sunken text-sm">
          <div className="mx-auto grid max-w-6xl gap-4 px-4 py-6 sm:grid-cols-[2fr_1fr] sm:px-6">
            <p className="max-w-prose">
              <strong>{BRAND.name} is independent and nonpartisan.</strong> It is not affiliated with the State of Texas,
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
              <p className="filing-label text-ink-muted">Official source of record</p>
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
