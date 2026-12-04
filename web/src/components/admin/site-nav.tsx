"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type NavItem = { href: string; label: string };

/**
 * Primary navigation as plain text links (Figma v1 masthead: Inter Medium 14,
 * 32px apart). The current section is set semibold, as Figma's "Current" folder
 * tab is, and announced with aria-current; there is no box, tab or underline.
 * Rendered once for desktop (inside the masthead) and once for small screens
 * (a row beneath it); CSS shows exactly one, so assistive technology meets one.
 */
export function SiteNav({ items, className }: { items: NavItem[]; className?: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className={className}>
      <ul className="flex flex-col lg:flex-row lg:gap-x-8">
        {items.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center text-sm leading-[1.45] text-ink no-underline decoration-1 underline-offset-[0.3em] hover:underline",
                  active ? "font-semibold" : "font-medium",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
