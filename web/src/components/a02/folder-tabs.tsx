"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { FOLDERS, SUPPORTING, folderFor } from "@/config/folders";
import { cn } from "@/lib/utils";

/**
 * The core navigation: For you, All bills and Legislature as folder tabs on the
 * light-blue band, with rounded upper corners; the open tab is the page's paper
 * and curves into the page at its feet (.folder-tab in globals.css). IBM Plex
 * Mono, used nowhere else. From 768px.
 */
export function FolderTabs() {
  const pathname = usePathname();
  const current = folderFor(pathname);
  return (
    <nav aria-label="Main" className="folder-tabs hidden md:block">
      <ul className="folder-tabs__list mx-auto max-w-[var(--page-max)] px-[var(--page-inline)] pt-5">
        {FOLDERS.map((f) => {
          const active = current?.href === f.href;
          return (
            <li key={f.href}>
              <Link href={f.href} aria-current={active ? "page" : undefined} className="folder-tab">
                {f.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Phones (29:6641 "Current folder"): a light-blue bar naming the open folder,
 * with "Change folder" opening the folder list. A native disclosure, so it
 * works without JavaScript; it closes after navigating.
 */
export function FolderBar() {
  const pathname = usePathname();
  const current = folderFor(pathname);
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);
  return (
    <div className="relative border-b border-tab-edge bg-folder md:hidden">
      <details ref={ref} className="group">
        <summary className="mx-auto flex min-h-11 max-w-[var(--page-max)] cursor-pointer list-none flex-wrap items-center justify-between gap-x-3 px-[var(--page-inline)] [&::-webkit-details-marker]:hidden">
          <span className={cn("text-body font-semibold text-ink", current && "folder-bar__current")}>{current ? current.label : "TexCivic"}</span>
          <span className="flex items-center gap-1.5 text-body font-semibold">
            Menu
            <svg aria-hidden="true" viewBox="0 0 14 14" className="size-3.5 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M3.5 5.5 7 9l3.5-3.5" />
            </svg>
          </span>
        </summary>
        <nav aria-label="Main" className="absolute inset-x-0 top-full z-20 border-y border-ink bg-paper">
          <ul className="mx-auto max-w-[var(--page-max)] px-[var(--page-inline)] py-2">
            {FOLDERS.map((f) => {
              const active = current?.href === f.href;
              return (
                <li key={f.href}>
                  <Link
                    href={f.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "folder-bar__tab flex min-h-11 items-center text-body no-underline",
                      active ? "font-semibold text-cobalt underline decoration-2 underline-offset-4" : "text-ink",
                    )}
                  >
                    {f.label}
                  </Link>
                </li>
              );
            })}
            {SUPPORTING.map((p) => (
              <li key={p.href} className="[&:nth-child(4)]:mt-1 [&:nth-child(4)]:border-t [&:nth-child(4)]:border-rule [&:nth-child(4)]:pt-1">
                <Link
                  href={p.href}
                  aria-current={pathname === p.href ? "page" : undefined}
                  className={cn("flex min-h-11 items-center text-body text-ink no-underline", pathname === p.href ? "font-semibold underline decoration-2 underline-offset-4" : "font-semibold")}
                >
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </details>
    </div>
  );
}
