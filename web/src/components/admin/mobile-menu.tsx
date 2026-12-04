"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { SiteNav, type NavItem } from "@/components/admin/site-nav";

/**
 * Figma (mobile masthead): a bordered "Menu" button beside Help Mode; the main
 * navigation opens beneath the masthead. A native disclosure, so it works
 * without JavaScript; it closes after navigating.
 */
export function MobileMenu({ items }: { items: NavItem[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);
  // The masthead folds as the page scrolls, so the panel is placed against the
  // masthead's current bottom edge rather than a fixed offset.
  useEffect(() => {
    const details = ref.current;
    if (!details) return;
    const place = () => {
      const header = details.closest("header");
      const row = details.offsetParent;
      if (!header || !(row instanceof HTMLElement)) return;
      const gap = header.getBoundingClientRect().bottom - row.getBoundingClientRect().bottom;
      details.style.setProperty("--menu-gap", `${Math.max(0, Math.round(gap))}px`);
    };
    const onToggle = () => {
      place();
      if (details.open) window.addEventListener("scroll", place, { passive: true });
      else window.removeEventListener("scroll", place);
    };
    details.addEventListener("toggle", onToggle);
    return () => {
      details.removeEventListener("toggle", onToggle);
      window.removeEventListener("scroll", place);
    };
  }, []);
  return (
    <details ref={ref} className="group lg:hidden">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center border border-ink px-3 text-sm font-medium group-open:bg-ink group-open:text-ink-inverse [&::-webkit-details-marker]:hidden">
        Menu
      </summary>
      <div className="absolute inset-x-0 top-[calc(100%+var(--menu-gap,0px))] border-y border-ink bg-surface">
        <SiteNav items={items} className="mx-auto max-w-[var(--page-max)] px-[var(--page-inline)] py-2" />
      </div>
    </details>
  );
}
