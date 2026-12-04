import Link from "next/link";
import type { BillListItem } from "@/lib/bills";
import { formatDate } from "@/lib/format";
import { billSlug } from "@/lib/search-params";
import { statusLabel } from "@/lib/status";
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
        "group relative -mx-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 px-3 py-4 transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-px after:bg-rule",
        selected ? "lg:bg-folder" : "lg:hover:bg-folder/50",
      )}
    >
      <h3 className="self-baseline">
        <Link
          href={href}
          data-preview-href={previewHref}
          data-preview-label={bill.identifier}
          className="entry-link font-meta text-2xl leading-none font-medium tracking-tight no-underline [word-spacing:-0.25em]"
        >
          {bill.identifier}
          <span className="sr-only">, {bill.session_id} session</span>
          {selected && <span className="hidden lg:block lg:sr-only"> (shown in the preview)</span>}
        </Link>
        <span aria-hidden="true" className="ml-2 font-meta text-xs text-ink-muted">
          {bill.session_id}
        </span>
      </h3>
      <p className="self-baseline text-right text-xs text-ink-muted">{statusLabel(bill.status)}</p>
      <p className="col-span-full text-[0.9375rem] lg:line-clamp-3 leading-snug text-pretty">{bill.caption}</p>
      {bill.filed_date && (
        <p className="col-span-full text-xs text-ink-muted">
          Filed <span className="meta text-ink">{formatDate(bill.filed_date)}</span>
        </p>
      )}
    </li>
  );
}
