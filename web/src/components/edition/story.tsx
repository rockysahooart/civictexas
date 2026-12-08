import Link from "next/link";
import { KeepTogether } from "@/components/keep-together";
import { formatDate } from "@/lib/format";
import { STANDING_LABELS, legalStanding } from "@/lib/help/status-guidance";
import { reasonText, type Evidence } from "@/lib/impact/choices";
import { keyDate, standingOf } from "@/lib/impact/edition";
import { billSourceUrl, type EligibleBill } from "@/lib/impact/lenses";
import { billSlug } from "@/lib/search-params";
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


/** "Adults 21 and older; People under 21; and Residential tenants": the groups a summary names, as it names them. */
function groupNames(groups: { group: string }[], max: number): string {
  const names = groups.slice(0, max).map((g) => g.group.replace(/\.$/, ""));
  const more = groups.length - names.length;
  if (more > 0) return `${names.join("; ")}; and ${more} more`;
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join("; ")}; and ${names.at(-1)}`;
}

/** One line: identifier, standing, the latest official action and, for a proposal, when it would take effect. */
export function StoryStatus({ bill }: { bill: EligibleBill }) {
  const standing = legalStanding(bill.status, bill.bill_type);
  const proposal = standingOf(bill) === "proposal";
  const when = keyDate(bill.analysis.effective);
  const action = bill.last_action_text && bill.last_action_date ? actionWords(bill.last_action_text) : null;
  const parts: React.ReactNode[] = [
    <span key="s" className="text-ink">{STANDING_LABELS[standing]}</span>,
    action ? (
      <span key="a">
        {/^filed$/i.test(action) ? "Filed" : action}
        {/^filed$/i.test(action) ? " " : ", "}
        {formatDate(bill.last_action_date)}
      </span>
    ) : bill.filed_date ? (
      <span key="a">Filed {formatDate(bill.filed_date)}</span>
    ) : null,
    when && proposal ? (
      <span key="w">
        {when.kind === "election"
          ? `Would go to voters ${when.date}, if the Legislature passes it`
          : `Would take effect ${when.date}, if passed`}
      </span>
    ) : null,
  ].filter(Boolean);
  return (
    <p className="story__status meta text-ink-muted">
      <Link href={billHref(bill)} className="link font-semibold whitespace-nowrap text-ink">
        {bill.identifier}
      </Link>
      {parts.map((p, i) => (
        <span key={i}>
          <span aria-hidden="true"> · </span>
          <span className="sr-only">. </span>
          {p}
        </span>
      ))}
    </p>
  );
}

/**
 * One bill as a story, in the order a reader needs it: what could change (the headline and one explanation), why
 * it is in the reader's edition (only when they chose something), or else who it could affect, then one line of
 * status. Everything else (every affected group and its effect, the official caption, the source) is one click away
 * in "Details". Every sentence is the reviewed summary's own text; the official caption is the Legislature's, in
 * the serif.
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
  const id = `story-${bill.session_id}-${bill.identifier.replace(/\s/g, "")}`;
  // A brief is a headline and one explanation; the deck is for the lead and secondary stories.
  const deck = size !== "brief" && analysis.deck ? analysis.deck : null;
  const groups = analysis.affected;
  return (
    <article className={cn("story space-y-3", className)} aria-labelledby={id}>
      {note && <p className="type-label text-kraft">{note}</p>}
      <H id={id} className={HEADLINE[size]}>
        <Link href={href} className="story__link">
          <KeepTogether text={analysis.headline} />
        </Link>
      </H>
      {deck && (
        <p className={cn("story__deck measure", size === "lead" ? "type-lede" : "text-body")}>
          <KeepTogether text={deck} />
        </p>
      )}

      {/* Why it is here, its status and the details: one block, so a lead can set it in a column beside its deck. */}
      <div className="story__body space-y-3">
        {evidence.length > 0 ? (
          <WhyForYou evidence={evidence} compact={size === "brief"} />
        ) : (
          groups.length > 0 && (
            <p className="story__who measure">
              <span className="font-semibold">Relevant to: </span>
              <KeepTogether text={`${groupNames(groups, size === "brief" ? 2 : 3)}.`} />
            </p>
          )
        )}

        <StoryStatus bill={bill} />

        <details className="disclosure measure">
          <summary>
            Details<span className="sr-only"> for {bill.identifier}</span>
          </summary>
          <div className="space-y-4 pt-1 pb-2">
            {groups.length > 0 && (
              <div className="space-y-2">
                <p className="font-semibold">Who it’s relevant to, and what it would mean</p>
                <ul className="space-y-2">
                  {groups.map((g, i) => (
                    <li key={`${g.group}-${i}`}>
                      <span className="font-semibold">{g.group}:</span> <KeepTogether text={g.effect} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {evidence.length > 1 && size === "brief" && <WhyForYou evidence={evidence.slice(1)} more />}
            <div className="space-y-1 text-body text-ink-muted">
              <p>
                <span className="text-ink">Official title:</span>{" "}
                <span className="type-official text-body text-ink"><KeepTogether text={bill.caption} /></span>
              </p>
              <p>
                <Link href={href} className="link whitespace-nowrap text-ink">
                  Full summary and record
                </Link>{" "}
                ·{" "}
                <a href={billSourceUrl(bill)} className="link whitespace-nowrap text-ink" rel="external">
                  Texas Legislature Online
                  <span className="sr-only"> page for {bill.identifier}</span>
                </a>
              </p>
            </div>
          </div>
        </details>
      </div>
    </article>
  );
}

/** "What this means for you: <the summary's sentence>", for the strongest of the reader's choices, with any condition. */
export function WhyForYou({ evidence, compact = false, more = false }: { evidence: Evidence[]; compact?: boolean; more?: boolean }) {
  const shown = compact ? evidence.slice(0, 1) : evidence.slice(0, 3);
  return (
    <div className="why-for-you measure space-y-2">
      {more && <p className="font-semibold">Also relevant to you</p>}
      <ul className="space-y-2">
        {shown.map((e) => {
          const r = reasonText(e);
          return (
            <li key={e.choice.id}>
              {!more && <span className="for-you__label">What this means for you{shown.length > 1 || evidence.length > 1 ? `, as someone who ${e.choice.phrase}` : ""}: </span>}
              {more && <span className="font-semibold">As someone who {e.choice.phrase}: </span>}
              <KeepTogether text={r.text} />
              {r.condition && <span className="block text-body text-ink-muted">Only if {lowerFirst(r.condition)}</span>}
              {r.source === "named" && (
                <span className="block text-body text-ink-muted">
                  The bill names “{r.label}”
                  {e.choice.parent && !e.choice.own.some((p) => p.test(r.label))
                    ? `, a group in ${e.choice.groupLabel.toLowerCase()}, the field your occupation is part of.`
                    : "."}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {compact && evidence.length > 1 && !more ? null : !compact && evidence.length > shown.length ? (
        <p className="text-body text-ink-muted">And {evidence.length - shown.length} more of your interests.</p>
      ) : null}
    </div>
  );
}

const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

/**
 * A section's stories on the page's column lines (.edition__stories in globals.css): the featured story with the next
 * briefs under it in the widest span, and later developments in a narrow rail beside it. On phones and tablets the
 * rail follows the briefs, so reading order is the order of strength.
 */
export function StoryGrid({
  lead,
  briefs,
  rail,
}: {
  lead: React.ReactNode;
  briefs: { key: string; node: React.ReactNode }[];
  rail: { key: string; node: React.ReactNode }[];
}) {
  return (
    <div className="edition__stories">
      <div className="edition__main">
        <div className="edition__lead">{lead}</div>
        {briefs.length > 0 && (
          <ul className="edition__briefs">
            {briefs.map((b) => (
              <li key={b.key} className="edition__brief">
                {b.node}
              </li>
            ))}
          </ul>
        )}
      </div>
      {rail.length > 0 && (
        <div className="edition__rail">
          <ul>
            {rail.map((b) => (
              <li key={b.key} className="edition__brief">
                {b.node}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
