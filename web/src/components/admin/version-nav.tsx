import Link from "next/link";
import type { Version } from "@/lib/bills";
import { cn } from "@/lib/utils";

/** Document versions as a quiet tab row on a hairline, like the section index: the
 *  selected version is ink on a 2px ink underline. It is a link with aria-current. */
export function VersionNav({ versions, selected }: { versions: Version[]; selected: string | null }) {
  return (
    <nav aria-label="Bill versions">
      <ol className="flex flex-wrap gap-x-6 border-b border-rule">
        {versions.map((v, i) => {
          const active = v.version_code === selected;
          return (
            <li key={v.id}>
              <Link
                href={`?version=${v.version_code}#text`}
                scroll={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 text-body font-semibold no-underline transition-colors",
                  active ? "border-ink text-ink" : "border-transparent text-ink-muted hover:border-rule-dashed hover:text-ink",
                )}
              >
                <span aria-hidden="true" className="text-small font-normal tabular-nums">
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
