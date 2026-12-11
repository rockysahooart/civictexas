import Link from "next/link";
import { StatusStamp } from "@/components/admin/status-stamp";
import type { BillListItem } from "@/lib/bills";
import { formatDate } from "@/lib/format";
import { billSlug } from "@/lib/search-params";
import { keepLastWordsTogether } from "@/lib/typography";
import { cn } from "@/lib/utils";

/**
 * One record in the compact legislative index (the left five columns of the
 * directory), set on a card from desktop up (.bill-index). The whole entry is one link to the full bill page; on desktop
 * PreviewLinks turns a click into "show in the preview".
 *
 * Every entry has the same shape: identifier, session and status on one line,
 * the official caption in the serif (the Legislature's words), then the filing
 * date. On phones hairlines divide entries; from desktop each entry is a card. The
 * entry shown in the preview (desktop only, where the preview exists) is marked by
 * a 2px cobalt edge, the identifier drops its underline, and a quiet "In preview"
 * label points across to the record.
 */
export function DirectoryEntry({
  bill,
  headline = null,
  previewHref,
  selected,
}: {
  bill: BillListItem;
  /** The plain-language headline, for a bill with a complete analysis. */
  headline?: string | null;
  previewHref: string;
  selected: boolean;
}) {
  const href = `/bills/${bill.session_id}/${billSlug(bill.bill_type, bill.bill_number)}`;
  return (
    <li
      data-selected={selected || undefined}
      className={cn(
        // Figma index row: 14px padding, 6px between lines, a hairline under each row.
        "group relative flex flex-col gap-[var(--space-line)] py-[var(--space-row)] after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-rule",
        // Selected: the hairlines above and below turn cobalt (the rule above covers the
        // previous entry's hairline), so the entry reads as held, not highlighted.
        selected &&
          "lg:before:absolute lg:before:inset-x-0 lg:before:-top-px lg:before:h-px lg:before:bg-select lg:after:bg-select",
      )}
    >
      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-[var(--space-line)]">
        <h3 className="flex items-baseline gap-x-2 font-normal">
          <Link
            href={href}
            data-preview-href={previewHref}
            data-preview-label={bill.identifier}
            aria-current={selected ? "true" : undefined}
            className={cn(
              "entry-link type-bill-number font-normal underline decoration-1 underline-offset-4",
              selected
                ? "decoration-rule lg:no-underline"
                : "decoration-rule group-hover:decoration-ink",
            )}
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
          <span aria-hidden="true" className="bill-entry__tag meta text-ink-muted">
            {bill.session_id}
          </span>
        </h3>
        {selected && (
          <span aria-hidden="true" className="ml-auto hidden self-center text-body font-medium text-ink lg:block">
            In preview →
          </span>
        )}
      </div>
      {headline && <p className="bill-entry__title text-body">{keepLastWordsTogether(headline)}</p>}
      <p className={cn("type-official lg:line-clamp-3", headline && "text-body text-ink-muted lg:line-clamp-2")}>
        {keepLastWordsTogether(bill.caption ?? "")}
      </p>
      <p className="bill-entry__meta flex flex-wrap items-center gap-x-2 text-body text-ink-muted">
        {bill.status !== "filed" && (
          <>
            <StatusStamp status={bill.status} />
            {bill.filed_date && <span aria-hidden="true">·</span>}
          </>
        )}
        {bill.filed_date && <span>Filed {formatDate(bill.filed_date)}</span>}
        {/* Phones: the session sits here, in the record line, rather than as a small tag beside the number. */}
        {bill.filed_date && (
          <span aria-hidden="true" className="bill-entry__session">
            ·
          </span>
        )}
        <span aria-hidden="true" className="bill-entry__session">
          {bill.session_id}
        </span>
      </p>
    </li>
  );
}
