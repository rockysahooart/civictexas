"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { FOLDERS, SUPPORTING, folderFor } from "@/config/folders";
import { cn } from "@/lib/utils";

/**
 * A02 primary navigation (27:3110 "Folder tabs"): lettered folder tabs on the
 * folder band. Closed folders are manila with a kraft edge; the open folder is
 * paper, outlined in ink, and breaks the ink edge beneath it so it reads as
 * the folder you are in. From 768px.
 */
export function FolderTabs() {
  const pathname = usePathname();
  const current = folderFor(pathname);
  return (
    <nav aria-label="Main" className="hidden border-b border-ink bg-folder-band md:block">
      <ul className="mx-auto flex max-w-[var(--page-max)] items-end gap-1 px-[var(--page-inline)] pt-5">
        {FOLDERS.map((f) => {
          const active = current?.href === f.href;
          return (
            <li key={f.href} className={cn(active && "relative -mb-px")}>
              <Link
                href={f.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-2.5 border pt-2.5 pr-[1.125rem] pb-2.5 pl-3.5 text-sm leading-[1.45] text-ink no-underline",
                  active
                    ? "border-ink border-b-paper bg-paper font-semibold"
                    : "border-tab-edge bg-folder font-medium hover:bg-[color-mix(in_srgb,var(--folder)_70%,var(--paper))]",
                )}
              >
                <span aria-hidden="true" className="type-label text-kraft">
                  {f.ref}
                </span>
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
 * A02 mobile (29:6641 "Current folder"): a manila bar naming the open folder,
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
        <summary className="mx-auto flex min-h-11 max-w-[var(--page-max)] cursor-pointer list-none items-center justify-between gap-3 px-[var(--page-inline)] [&::-webkit-details-marker]:hidden">
          <span className="type-label text-ink">
            {current ? `Folder ${current.ref} · ${current.label}` : "Folders"}
          </span>
          <span className="flex items-center gap-1.5 text-sm font-medium">
            Change folder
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
                    className={cn("flex min-h-11 items-center gap-2.5 text-sm text-ink no-underline", active ? "font-semibold" : "font-medium")}
                  >
                    <span aria-hidden="true" className="type-label w-3 text-kraft">
                      {f.ref}
                    </span>
                    {f.label}
                  </Link>
                </li>
              );
            })}
            {SUPPORTING.map((p) => (
              <li key={p.href} className="first:border-t-0 [&:nth-child(6)]:mt-1 [&:nth-child(6)]:border-t [&:nth-child(6)]:border-rule [&:nth-child(6)]:pt-1">
                <Link
                  href={p.href}
                  aria-current={pathname === p.href ? "page" : undefined}
                  className={cn("flex min-h-11 items-center pl-[1.375rem] text-sm text-ink no-underline", pathname === p.href ? "font-semibold" : "font-medium")}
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
