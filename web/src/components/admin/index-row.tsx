import Link from "next/link";
import { StatusStamp } from "@/components/admin/status-stamp";
import type { BillListItem } from "@/lib/bills";
import { formatDate } from "@/lib/format";
import { billSlug } from "@/lib/search-params";

export function cleanActionText(text: string): string {
  return text.replace(/^\d{2}\/\d{2}\/\d{4}\s+[HSE]\s+/, "");
}

/**
 * One record in the legislative index: identifier, status, caption, filing date, last action.
 * The whole entry is one link target (see .entry-link); the identifier is the link text.
 */
export function IndexRow({
  bill,
  headingLevel = 3,
}: {
  bill: BillListItem;
  headingLevel?: 2 | 3;
}) {
  const href = `/bills/${bill.session_id}/${billSlug(bill.bill_type, bill.bill_number)}`;
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <li className="group relative grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 border-b border-rule py-3 transition-colors hover:border-ink md:grid-cols-[9rem_minmax(0,1fr)_auto]">
      <Heading className="type-record self-baseline">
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
      <div className="justify-self-end md:col-start-3 md:row-start-1 md:self-baseline">
        <StatusStamp status={bill.status} />
      </div>
      <p className="col-span-2 measure leading-snug md:col-span-1 md:col-start-2 md:row-start-1">
        {bill.caption}
      </p>
      {(bill.filed_date || bill.last_action_text) && (
        <p className="col-span-2 text-sm text-ink-muted md:col-span-1 md:col-start-2">
          {bill.filed_date && (
            <>
              Filed{" "}
              <span className="meta text-ink">
                {formatDate(bill.filed_date)}
              </span>
            </>
          )}
          {bill.filed_date && bill.last_action_text && " · "}
          {bill.last_action_text && (
            <>
              Latest:{" "}
              <span className="meta">{formatDate(bill.last_action_date)}</span>{" "}
              {cleanActionText(bill.last_action_text)}
            </>
          )}
        </p>
      )}
    </li>
  );
}
