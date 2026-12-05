import { TRANSPARENCY } from "@/config/brand";

/**
 * The site's folders (A02 · Public Records Office): the primary navigation as
 * lettered folder tabs. Destinations are the production ones; "Index" is the
 * homepage, which the wordmark also opens.
 */
export const FOLDERS = [
  { ref: "A", href: "/", label: "Index", title: "Index" },
  { ref: "B", href: "/bills", label: "Legislation", title: "Register of bills" },
  { ref: "C", href: "/legislature", label: "Legislature", title: "The Legislature" },
  { ref: "D", href: TRANSPARENCY.path, label: "Sources", title: "Sources and transparency" },
  { ref: "E", href: "/about", label: "About", title: "About" },
] as const;

export type Folder = (typeof FOLDERS)[number];

export function folderFor(pathname: string): Folder | undefined {
  if (pathname === "/") return FOLDERS[0];
  return FOLDERS.slice(1).find((f) => pathname === f.href || pathname.startsWith(`${f.href}/`));
}

/** "Folder B · Register of bills": the mono kicker above a page title. */
export function folderKicker(href: string): string {
  const f = FOLDERS.find((x) => x.href === href)!;
  return `Folder ${f.ref} · ${f.title}`;
}
