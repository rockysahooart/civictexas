import Link from "next/link";
import type { Version } from "@/lib/bills";
import { cn } from "@/lib/utils";

/** Document versions as A02 segmented tabs: joined 1px ink boxes on card stock; the
 *  selected one is filled in ink. The selected version is a link with aria-current. */
export function VersionNav({ versions, selected }: { versions: Version[]; selected: string | null }) {
  return (
    <nav aria-label="Bill versions">
      <ol className="flex flex-wrap">
        {versions.map((v, i) => {
          const active = v.version_code === selected;
          return (
            <li key={v.id} className="-mb-px -ml-px first:ml-0">
              <Link
                href={`?version=${v.version_code}#text`}
                scroll={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 border border-ink px-3.5 text-sm font-medium no-underline",
                  active ? "bg-selected text-selected-fg" : "bg-surface hover:bg-folder",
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
