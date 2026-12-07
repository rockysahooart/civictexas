import Link from "next/link";
import { StatusStamp } from "@/components/admin/status-stamp";
import { formatDate } from "@/lib/format";
import { STANDING_LABELS, legalStanding } from "@/lib/help/status-guidance";
import { reasonText, type Evidence } from "@/lib/impact/choices";
import { keyDate, standingOf } from "@/lib/impact/edition";
import { billSourceUrl, type EligibleBill } from "@/lib/impact/lenses";
import { billSlug } from "@/lib/search-params";
import { keepLastWordsTogether } from "@/lib/typography";
import { cn } from "@/lib/utils";

/** Strip the date and chamber TLO puts in front of an action ("12/03/2026 H Filed" → "Filed"). */
const actionWords = (text: string) => text.replace(/^\d{1,2}\/\d{1,2}\/\d{4}\s+[HSE]\s+/, "");

export const billHref = (b: Pick<EligibleBill, "session_id" | "bill_type" | "bill_number">) =>
  `/bills/${b.session_id}/${billSlug(b.bill_type, b.bill_number)}`;

export type StorySize = "lead" | "major" | "brief";

const HEADLINE: Record<StorySize, string> = {
  lead: "type-headline-lead",
  major: "type-headline",
  brief: "type-headline-brief",
};

/**
 * One bill as a story, in the order a reader needs it: what could change (the headline), who could be affected,
 * why it matters to the reader (only when they chose something), where it stands, then the official identifier
 * and the evidence. Every sentence is the reviewed summary's own text; the official caption is the
 * Legislature's, in the serif.
 */
export function Story({
  bill,
  size = "major",
  evidence = [],
  headingLevel = 3,
  note,
  className,
}: {
  bill: EligibleBill;
  size?: StorySize;
  /** Why it is in the reader's edition. */
  evidence?: Evidence[];
  headingLevel?: 2 | 3 | 4;
  /** A line above the headline, such as "New since your last visit". */
  note?: string;
  className?: string;
}) {
  const { analysis } = bill;
  const H = `h${headingLevel}` as "h2" | "h3" | "h4";
  const href = billHref(bill);
  const standing = legalStanding(bill.status, bill.bill_type);
  const proposal = standingOf(bill) === "proposal";
  const groups = analysis.affected.slice(0, size === "lead" ? 4 : size === "major" ? 3 : 2);
  const when = keyDate(analysis.effective);
  return (
    <article className={cn("story space-y-3", className)} aria-labelledby={`story-${bill.session_id}-${bill.identifier.replace(/\s/g, "")}`}>
      {note && <p className="type-label text-kraft">{note}</p>}
      <H id={`story-${bill.session_id}-${bill.identifier.replace(/\s/g, "")}`} className={HEADLINE[size]}>
        <Link href={href} className="story__link">
          {keepLastWordsTogether(analysis.headline)}
        </Link>
      </H>
      {size !== "brief" && analysis.deck && (
        <p className={cn("measure", size === "lead" ? "type-lede" : "text-[1.0625rem] leading-[1.5]")}>
          {keepLastWordsTogether(analysis.deck)}
        </p>
      )}

      {groups.length > 0 && (
        <div className="space-y-1">
          <p className="type-label text-ink-muted">Who could be affected</p>
          <ul className={cn("measure space-y-1.5", size === "brief" ? "text-[0.875rem] leading-[1.45]" : "text-[0.9375rem] leading-[1.5]")}>
            {groups.map((g, i) => (
              <li key={`${g.group}-${i}`}>
                <span className="font-semibold">{g.group}.</span> {keepLastWordsTogether(g.effect)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {evidence.length > 0 && <WhyForYou evidence={evidence} compact={size === "brief"} />}

      <p className="story__status meta flex flex-wrap items-center gap-x-3 gap-y-1">
        <StatusStamp status={bill.status} />
        <span>{STANDING_LABELS[standing]}</span>
        {bill.last_action_text && bill.last_action_date ? (
          <span className="text-ink-muted">
            {actionWords(bill.last_action_text)}, {formatDate(bill.last_action_date)}
          </span>
        ) : bill.filed_date ? (
          <span className="text-ink-muted">Filed {formatDate(bill.filed_date)}</span>
        ) : null}
        {when && proposal && (
          <span className="text-ink-muted">
            {when.kind === "election"
              ? `Would go to voters ${when.date}, if the Legislature passes it`
              : `Would take effect ${when.date}, if passed`}
          </span>
        )}
      </p>

      <p className="meta text-ink-muted">
        <Link href={href} className="link font-semibold text-ink">
          {bill.identifier}
        </Link>
        <span className="sr-only">,</span> {bill.session_id} session ·{" "}
        <span className="type-official text-[0.875rem] italic">{keepLastWordsTogether(bill.caption)}</span>{" "}
        <span className="whitespace-nowrap">·</span>{" "}
        <a href={billSourceUrl(bill)} className="link whitespace-nowrap" rel="external">
          Official record
          <span className="sr-only"> for {bill.identifier} (Texas Legislature Online)</span>
        </a>
      </p>
    </article>
  );
}

/** "For you: Renters. <the summary's sentence>" with the level and any condition. */
export function WhyForYou({ evidence, compact = false }: { evidence: Evidence[]; compact?: boolean }) {
  const shown = compact ? evidence.slice(0, 1) : evidence.slice(0, 3);
  return (
    <div className="why-for-you measure space-y-1.5">
      <p className="type-label text-kraft">Why it’s in your edition</p>
      <ul className="space-y-1.5 text-[0.9375rem] leading-[1.5]">
        {shown.map((e) => {
          const r = reasonText(e);
          return (
            <li key={e.choice.id}>
              <span className="font-semibold">For someone who {e.choice.phrase}:</span>{" "}
              {r.source === "named" && <span className="text-ink-muted">The bill names “{r.label}”: </span>}
              {keepLastWordsTogether(r.text)}
              {r.condition && <span className="block text-ink-muted">Only if: {r.condition}</span>}
              {e.choice.parent && r.source === "named" && !e.choice.own.some((p) => p.test(r.label)) && (
                <span className="block text-xs text-ink-muted">
                  It names a group in {e.choice.groupLabel.toLowerCase()}, the field your occupation is part of, not your occupation itself.
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {evidence.length > shown.length && (
        <p className="text-xs text-ink-muted">And {evidence.length - shown.length} more of your choices.</p>
      )}
    </div>
  );
}
