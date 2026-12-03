import Link from "next/link";
import { StatusStamp } from "@/components/admin/status-stamp";
import type { BillListItem } from "@/lib/bills";
import { formatDate } from "@/lib/format";
import { billSlug } from "@/lib/search-params";

export function cleanActionText(text: string): string {
  return text.replace(/^\d{2}\/\d{2}\/\d{4}\s+[HSE]\s+/, "");
}

/** One record in the legislative index: identifier, status, caption, last action. */
export function IndexRow({ bill, headingLevel = 3 }: { bill: BillListItem; headingLevel?: 2 | 3 }) {
  const href = `/bills/${bill.session_id}/${billSlug(bill.bill_type, bill.bill_number)}`;
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <li className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-b border-rule py-4">
      <Heading className="text-lg leading-tight">
        <Link href={href} className="font-meta font-semibold underline decoration-rule decoration-2 underline-offset-4 hover:decoration-accent">
          {bill.identifier}
          <span className="sr-only">, {bill.session_id} session</span>
        </Link>
        <span aria-hidden="true" className="ml-2 font-meta text-xs font-normal text-ink-muted">
          {bill.session_id}
        </span>
      </Heading>
      <div className="row-span-1 justify-self-end">
        <StatusStamp status={bill.status} />
      </div>
      <p className="col-span-2 max-w-3xl font-document text-[0.95rem] leading-snug">{bill.caption}</p>
      {bill.last_action_text && (
        <p className="col-span-2 text-sm text-ink-muted">
          <span className="meta">{formatDate(bill.last_action_date)}</span> · {cleanActionText(bill.last_action_text)}
        </p>
      )}
    </li>
  );
}
