import Link from "next/link";
import { StatusStamp } from "@/components/admin/status-stamp";
import type { BillListItem } from "@/lib/bills";
import { formatDate } from "@/lib/format";
import { billSlug } from "@/lib/search-params";
import { cn } from "@/lib/utils";

/**
 * One record in the compact legislative index (the left third of the
 * directory). The whole entry is one link to the full bill page; on desktop
 * PreviewLinks turns a click into "show in the preview". The selected entry
 * sits on manila (desktop only, where the preview exists).
 */
export function DirectoryEntry({
  bill,
  previewHref,
  selected,
}: {
  bill: BillListItem;
  previewHref: string;
  selected: boolean;
}) {
  const href = `/bills/${bill.session_id}/${billSlug(bill.bill_type, bill.bill_number)}`;
  return (
    <li
      className={cn(
        // Figma index row: 14px padding, 6px between lines, a hairline under each row.
        // The selected row's manila extends 12px into the gutter on both sides; the
        // text stays on the column edge.
        "group relative -mx-[var(--space-stack)] flex flex-col gap-[var(--space-line)] px-[var(--space-stack)] py-[var(--space-row)] transition-colors after:absolute after:inset-x-[var(--space-stack)] after:bottom-0 after:h-px after:bg-rule",
        selected ? "lg:bg-folder" : "lg:hover:bg-folder/50",
      )}
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-[var(--space-line)]">
        <h3 className="flex items-baseline gap-x-2.5">
          <Link
            href={href}
            data-preview-href={previewHref}
            data-preview-label={bill.identifier}
            className="entry-link font-meta text-xl leading-tight font-medium tracking-tight no-underline [word-spacing:-0.25em]"
          >
            {bill.identifier}
            <span className="sr-only">, {bill.session_id} session</span>
            {selected && (
              <span className="hidden lg:block lg:sr-only">
                {" "}
                (shown in the preview)
              </span>
            )}
          </Link>
          <span
            aria-hidden="true"
            className="font-meta text-[0.6875rem] tracking-[0.06em] text-ink-muted uppercase"
          >
            {bill.session_id}
          </span>
        </h3>
        <p>
          <StatusStamp status={bill.status} />
        </p>
      </div>
      <p className="text-sm leading-normal text-pretty lg:line-clamp-3">
        {bill.caption}
      </p>
      {bill.filed_date && (
        <p className="font-meta text-xs text-ink-muted">
          Filed {formatDate(bill.filed_date)}
        </p>
      )}
    </li>
  );
}
