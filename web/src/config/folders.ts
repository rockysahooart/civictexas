import { TRANSPARENCY } from "@/config/brand";

/**
 * The site's folders (A02 · Public Records Office): the primary navigation as lettered folder tabs. The first
 * three are the primary experiences (an overview and two briefings); the bill register and the Legislature are
 * supporting folders. Sources and About sit in the footer and in the mobile folder list.
 */
export const FOLDERS = [
  { ref: "A", href: "/", label: "Overview", title: "Overview" },
  { ref: "B", href: "/my-life", label: "My life", title: "My life" },
  { ref: "C", href: "/my-profession", label: "My profession", title: "My profession" },
  { ref: "D", href: "/bills", label: "Bills", title: "Register of bills" },
  { ref: "E", href: "/legislature", label: "Legislature", title: "The Legislature" },
] as const;

/** Supporting pages listed after the folders in the mobile folder list. */
export const SUPPORTING = [
  { href: TRANSPARENCY.path, label: "Sources and transparency" },
  { href: "/about", label: "About" },
] as const;

export type Folder = (typeof FOLDERS)[number];

export function folderFor(pathname: string): Folder | undefined {
  if (pathname === "/") return FOLDERS[0];
  return FOLDERS.slice(1).find((f) => pathname === f.href || pathname.startsWith(`${f.href}/`));
}

/** "Folder D · Register of bills": the kicker above a page title. */
export function folderKicker(href: string): string {
  const f = FOLDERS.find((x) => x.href === href);
  if (!f)
    return href === TRANSPARENCY.path
      ? "Sources and transparency"
      : href === "/about"
        ? "About"
        : href === "/awaiting-impact-analysis"
          ? "Coverage"
          : "";
  return `Folder ${f.ref} · ${f.title}`;
}
