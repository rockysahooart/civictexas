"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type NavItem = { href: string; label: string };

/**
 * Primary navigation as plain text links on the masthead's baseline. The current
 * section is marked by ink and a 2px rule beneath it, not by a box or tab.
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
                  "inline-flex min-h-11 items-center border-b-2 pt-0.5 text-sm font-medium text-ink no-underline",
                  active ? "border-ink font-semibold" : "border-transparent hover:border-rule",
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
