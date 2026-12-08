import { TRANSPARENCY } from "@/config/brand";

/**
 * The site's folders (A02 · Public Records Office): the primary navigation as lettered folder tabs. The front page
 * is the primary experience (the reader's edition); the bill register, the Legislature and the calendar are supporting
 * folders, and About says who runs the site and where its records come from. Sources and transparency belongs to
 * About; it is also in the footer and the mobile folder list.
 */
export const FOLDERS = [
  { ref: "A", href: "/", label: "For you", title: "For you" },
  { ref: "B", href: "/bills", label: "All bills", title: "All bills" },
  { ref: "C", href: "/legislature", label: "Legislature", title: "The Legislature" },
  { ref: "D", href: "/calendar", label: "Calendar", title: "Calendar" },
  { ref: "E", href: "/about", label: "About", title: "About" },
] as const;

/** Supporting pages listed after the folders in the mobile folder list. */
export const SUPPORTING = [{ href: TRANSPARENCY.path, label: TRANSPARENCY.label }] as const;

export type Folder = (typeof FOLDERS)[number];

export function folderFor(pathname: string): Folder | undefined {
  if (pathname === "/") return FOLDERS[0];
  if (pathname === TRANSPARENCY.path || pathname.startsWith(`${TRANSPARENCY.path}/`)) return FOLDERS[4];
  return FOLDERS.slice(1).find((f) => pathname === f.href || pathname.startsWith(`${f.href}/`));
}

/** The section a page belongs to, as a short kicker above its title ("All bills"). */
export function folderKicker(href: string): string {
  const f = FOLDERS.find((x) => x.href === href);
  if (!f)
    return href === TRANSPARENCY.path
      ? TRANSPARENCY.label
      : href === "/awaiting-impact-analysis"
        ? "All bills"
        : "";
  return f.title;
}
