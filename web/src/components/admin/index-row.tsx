import Link from "next/link";
import { StatusStamp } from "@/components/admin/status-stamp";
import type { BillListItem } from "@/lib/bills";
import { formatDate } from "@/lib/format";
import { billSlug } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export function cleanActionText(text: string): string {
  return text.replace(/^\d{2}\/\d{2}\/\d{4}\s+[HSE]\s+/, "");
}

/** The filing action repeated as the latest action adds nothing; show it once. */
function latestIsFiling(bill: BillListItem): boolean {
  if (!bill.filed_date || !bill.last_action_text || !bill.last_action_date) return false;
  return (
    /^filed\b/i.test(cleanActionText(bill.last_action_text)) &&
    formatDate(bill.filed_date) === formatDate(bill.last_action_date)
  );
}

/**
 * One record in the legislative index: identifier and status stamp in the first
 * two columns, caption and dates in the rest. The entry repeats the page grid's
 * columns and gutters (4 / 8 / `wide` ? 12 : 7), so in a section spanning that
 * many page columns its lines land on the page grid.
 * The whole entry is one link target (.entry-link); the identifier is the link text.
 */
export function IndexRow({
  bill,
  headingLevel = 3,
  wide = true,
}: {
  bill: BillListItem;
  headingLevel?: 2 | 3;
  /** true when the list spans all 12 desktop columns; false for a 7-column list. */
  wide?: boolean;
}) {
  const href = `/bills/${bill.session_id}/${billSlug(bill.bill_type, bill.bill_number)}`;
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const showLatest = Boolean(bill.last_action_text) && !latestIsFiling(bill);
  return (
    <li
      className={cn(
        "group relative grid grid-cols-4 gap-x-4 gap-y-1 border-b border-rule py-3 transition-colors hover:border-ink md:grid-cols-8 md:gap-x-6 lg:gap-x-8",
        wide ? "lg:grid-cols-12" : "lg:grid-cols-7",
      )}
    >
      <Heading className="type-record col-span-2 self-baseline">
        <Link
          href={href}
          className="entry-link inline-flex min-h-11 items-center font-meta font-medium underline decoration-rule decoration-1 underline-offset-4 group-hover:decoration-ink md:min-h-0"
        >
          {bill.identifier}
          <span className="sr-only">, {bill.session_id} session</span>
        </Link>
        <span
          aria-hidden="true"
          className="ml-2 font-meta text-xs font-normal text-ink-muted"
        >
          {bill.session_id}
        </span>
      </Heading>
      <div className="col-span-2 self-baseline justify-self-end md:col-start-1 md:row-start-2 md:self-start md:justify-self-start">
        <StatusStamp status={bill.status} />
      </div>
      <p className="measure col-span-full leading-snug md:col-start-3 md:row-start-1 md:[grid-column-end:-1]">
        {bill.caption}
      </p>
      {(bill.filed_date || showLatest) && (
        <p className="col-span-full text-sm text-ink-muted md:col-start-3 md:row-start-2 md:[grid-column-end:-1]">
          {bill.filed_date && (
            <>
              Filed{" "}
              <span className="meta text-ink">
                {formatDate(bill.filed_date)}
              </span>
            </>
          )}
          {bill.filed_date && showLatest && " · "}
          {showLatest && (
            <>
              Latest:{" "}
              <span className="meta">{formatDate(bill.last_action_date)}</span>{" "}
              {cleanActionText(bill.last_action_text!)}
            </>
          )}
        </p>
      )}
    </li>
  );
}
