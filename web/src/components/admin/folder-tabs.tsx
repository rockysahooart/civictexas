"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type TabItem = { href: string; label: string; code: string };

/**
 * Primary navigation as manila folder tabs. Full-size touch targets at every
 * width: on narrow screens the tabs share the row equally instead of shrinking.
 */
export function FolderTabs({ items }: { items: TabItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="-mb-px">
      <ul className="flex flex-wrap gap-1">
        {items.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <li key={item.href} className="min-w-0 flex-1 sm:flex-none">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 flex-col justify-center border border-b-0 px-1.5 pt-1.5 pb-1 text-[0.8125rem] font-semibold no-underline min-[400px]:px-3 sm:px-5 sm:text-sm",
                  active
                    ? "relative z-10 border-folder-edge border-t-ink border-t-[3px] bg-folder text-ink"
                    : "border-rule bg-surface-sunken text-ink hover:bg-folder/60",
                )}
              >
                <span aria-hidden="true" className="font-meta text-[0.625rem] font-medium text-ink-muted">
                  {item.code}
                </span>
                <span className="truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
