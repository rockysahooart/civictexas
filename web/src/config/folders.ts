import { TRANSPARENCY } from "@/config/brand";

/**
 * The site's folders (A02 · Public Records Office): the primary navigation as lettered folder tabs. The front page
 * is the primary experience (the reader's edition); the bill register, the Legislature and the calendar are supporting folders.
 * Sources and About sit in the footer and in the mobile folder list.
 */
export const FOLDERS = [
  { ref: "A", href: "/", label: "For you", title: "For you" },
  { ref: "B", href: "/bills", label: "All bills", title: "All bills" },
  { ref: "C", href: "/legislature", label: "Legislature", title: "The Legislature" },
  { ref: "D", href: "/calendar", label: "Calendar", title: "Calendar" },
] as const;

/** Supporting pages listed after the folders in the mobile folder list. */
export const SUPPORTING = [
  { href: TRANSPARENCY.path, label: TRANSPARENCY.label },
  { href: "/about", label: "About" },
] as const;

export type Folder = (typeof FOLDERS)[number];

export function folderFor(pathname: string): Folder | undefined {
  if (pathname === "/") return FOLDERS[0];
  return FOLDERS.slice(1).find((f) => pathname === f.href || pathname.startsWith(`${f.href}/`));
}

/** The section a page belongs to, as a short kicker above its title ("All bills"). */
export function folderKicker(href: string): string {
  const f = FOLDERS.find((x) => x.href === href);
  if (!f)
    return href === TRANSPARENCY.path
      ? TRANSPARENCY.label
      : href === "/about"
        ? "About"
        : href === "/awaiting-impact-analysis"
          ? "All bills"
          : "";
  return f.title;
}
