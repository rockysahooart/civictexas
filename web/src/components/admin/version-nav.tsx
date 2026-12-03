import Link from "next/link";
import type { Version } from "@/lib/bills";
import { cn } from "@/lib/utils";

/** Document versions as index tabs. The selected version is a link with aria-current. */
export function VersionNav({ versions, selected }: { versions: Version[]; selected: string | null }) {
  return (
    <nav aria-label="Bill versions">
      <ol className="flex flex-wrap gap-1.5">
        {versions.map((v, i) => {
          const active = v.version_code === selected;
          return (
            <li key={v.id}>
              <Link
                href={`?version=${v.version_code}#text`}
                scroll={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 border px-3 text-sm font-semibold no-underline",
                  active ? "border-ink bg-selected text-selected-fg" : "border-control bg-surface hover:bg-folder",
                )}
              >
                <span aria-hidden="true" className="font-meta text-xs font-normal">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {v.description}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
