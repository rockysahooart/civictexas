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

export type StorySize = "lead" | "major" | "brief" | "compact";

const HEADLINE: Record<StorySize, string> = {
  lead: "type-headline-lead",
  major: "type-headline",
  brief: "type-headline-brief",
  compact: "type-headline-brief",
};

/**
 * Who a story is relevant to, as the summary names them: the first few groups, one to a line (a group's own name may
 * hold commas, so they are never run together in a sentence), and how many more there are under More details.
 */
function RelevantTo({ groups, max }: { groups: { group: string }[]; max: number }) {
  const shown = groups.slice(0, max);
  const more = groups.length - shown.length;
  return (
    <div className="story__who measure">
      <p className="story__label">Relevant to</p>
      <ul>
        {shown.map((g, i) => (
          <li key={`${g.group}-${i}`}>
            <KeepTogether text={g.group.replace(/\.$/, "")} />
          </li>
        ))}
      </ul>
      {more > 0 && (
        <p className="text-ink-muted">
          And {more} more {more === 1 ? "group" : "groups"}, under More details
        </p>
      )}
    </div>
  );
}

/**
 * The legislative record, consolidated: the bill's number and its standing, then the latest official action and, for
 * a proposal, when it would take effect. On phones one line, run together with dots; from desktop each fact is its
 * own line. The number is a fact, not a link: "Read bill" goes to the same page.
 */
export function StoryStatus({ bill }: { bill: EligibleBill }) {
  const standing = legalStanding(bill.status, bill.bill_type);
  const proposal = standingOf(bill) === "proposal";
  const when = keyDate(bill.analysis.effective);
  const action = bill.last_action_text && bill.last_action_date ? actionWords(bill.last_action_text) : null;
  const facts: React.ReactNode[] = [
    action ? (
      <>
        {/^filed$/i.test(action) ? "Filed" : action}
        {/^filed$/i.test(action) ? " " : ", "}
        {formatDate(bill.last_action_date)}
      </>
    ) : bill.filed_date ? (
      <>Filed {formatDate(bill.filed_date)}</>
    ) : null,
    when && proposal
      ? when.kind === "election"
        ? `Would go to voters ${when.date}, if the Legislature passes it`
        : `Would take effect ${when.date}, if passed`
      : null,
  ].filter(Boolean);
  const sep = (
    <span className="story__sep">
      <span aria-hidden="true"> · </span>
      <span className="sr-only">. </span>
    </span>
  );
  return (
    <p className="story__status meta text-ink-muted">
      <span className="story__id font-semibold whitespace-nowrap text-ink">{bill.identifier}</span>
      {sep}
      <span className="text-ink">{STANDING_LABELS[standing]}</span>
      {facts.map((f, i) => (
        <span key={i} className="story__fact">
          {sep}
          {f}
        </span>
      ))}
    </p>
  );
}

const sourceLink = (bill: EligibleBill, className: string) => (
  <a href={billSourceUrl(bill)} className={className} rel="external">
    Official record on Texas Legislature Online<span className="sr-only"> for {bill.identifier}</span>
  </a>
);

/**
 * One bill as an editorial card, in the order a reader needs it:
 *   headline       what could change, at the size its place on the page gives it
 *   summary        the plain-language explanation (featured and standard cards; compact cards in the rail go
 *                  without, and phones keep briefs to a headline and one explanation)
 *   relevance      why it is in the reader's edition, when they chose something, or else who it is relevant to,
 *                  set apart on a tint from desktop up
 *   record         the bill's number, standing and dates, and (from desktop) the official record as a tertiary link
 *   actions        "Read bill", the one primary action (the bill's page), then "More details" (every group and what
 *                  it would mean, and the official title)
 * Every sentence is the reviewed summary's own text; the official caption is the Legislature's, in the serif.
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
  const brief = size === "brief" || size === "compact";
  // Compact cards (the rail) go without the summary; a standard card has it from desktop up.
  const deck = size !== "compact" && analysis.deck ? analysis.deck : null;
  const groups = analysis.affected;
  return (
    <article className={cn("story", `story--${size}`, "space-y-3", className)} aria-labelledby={id}>
      {note && <p className="type-label text-kraft">{note}</p>}
      <H id={id} className={HEADLINE[size]}>
        <Link href={href} className="story__link">
          <KeepTogether text={analysis.headline} />
        </Link>
      </H>
      {deck && (
        <p className={cn("story__deck measure", size === "lead" ? "type-lede" : "text-body", size === "brief" && "story__deck--card")}>
          <KeepTogether text={deck} />
        </p>
      )}

      {/* Relevance, record and actions: one block, so a featured card can set it in a column beside its summary. */}
      <div className="story__body">
        {(evidence.length > 0 || groups.length > 0) && (
          <div className="story__relevance">
            {evidence.length > 0 ? (
              <WhyForYou evidence={evidence} compact={brief} />
            ) : (
              <RelevantTo groups={groups} max={brief ? 2 : 3} />
            )}
          </div>
        )}

        <div className="story__foot">
          <div className="story__record">
            <StoryStatus bill={bill} />
            <p className="story__source meta">{sourceLink(bill, "story__tertiary")}</p>
          </div>
          <div className="story__actions">
            <Link href={href} className="story__read">
              Read bill<span className="sr-only"> {bill.identifier}</span>
            </Link>
            <details className="disclosure story__more measure">
              <summary>
                More details<span className="sr-only"> for {bill.identifier}</span>
              </summary>
              <div className="story__details space-y-4">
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
                {evidence.length > 1 && brief && <WhyForYou evidence={evidence.slice(1)} more />}
                <div className="space-y-1 text-body text-ink-muted">
                  <p>
                    <span className="text-ink">Official title:</span>{" "}
                    <span className="type-official text-body text-ink"><KeepTogether text={bill.caption} /></span>
                  </p>
                  {/* Phones keep the official record here; from desktop it is in the card's record. */}
                  <p className="story__source--details">{sourceLink(bill, "link text-ink")}</p>
                </div>
              </div>
            </details>
          </div>
        </div>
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
