import Link from "next/link";
import { StatusStamp } from "@/components/admin/status-stamp";
import { KeepTogether } from "@/components/keep-together";
import { formatDate, formatTimestampDate } from "@/lib/format";
import { STANDING_LABELS, legalStanding } from "@/lib/help/status-guidance";
import { LEVEL_WORDS, billSourceUrl, explainImpact, type BriefingMatch, type Implication } from "@/lib/impact/lenses";
import { billSlug } from "@/lib/search-params";
import { keepLastWordsTogether } from "@/lib/typography";
import { cn } from "@/lib/utils";

/** Strip the date and chamber TLC puts in front of an action ("12/03/2026 H Filed" → "Filed"). */
const actionWords = (text: string) => text.replace(/^\d{1,2}\/\d{1,2}\/\d{4}\s+[HSE]\s+/, "");

/** How many affected groups to show before "more". */
const SHOWN = 3;

function Sections({ sections }: { sections: string[] }) {
  if (sections.length === 0) return null;
  return (
    <span className="block text-xs text-ink-muted">
      <span className="sr-only">Cited from </span>
      <span aria-hidden="true">Cites </span>
      {sections.slice(0, 3).join(" · ")}
      {sections.length > 3 ? ` and ${sections.length - 3} more` : ""}
    </span>
  );
}

/**
 * One bill in a briefing, as a ledger entry. Every statement in it comes from a reviewed summary that cites the
 * bill text: what it does, why it matters for what the visitor chose, who could be affected and how, the
 * exceptions, where it stands and the official source. Only bills that meet the eligibility rule get here.
 */
export function BriefingItem({
  match,
  only,
  also,
  headingLevel = 3,
}: {
  match: BriefingMatch;
  /** Show only the reason for this lens (in a professional section). */
  only?: string;
  /** Other professional implications the bill is filed under. */
  also?: Implication[];
  headingLevel?: 3 | 4 | 5;
}) {
  const { bill } = match;
  const { analysis } = bill;
  const H = `h${headingLevel}` as "h3" | "h4" | "h5";
  const reasons = only ? match.reasons.filter((r) => r.lens.id === only) : match.reasons;
  const standing = legalStanding(bill.status, bill.bill_type);
  const href = `/bills/${bill.session_id}/${billSlug(bill.bill_type, bill.bill_number)}`;
  const isLaw = standing === "enacted";
  const { affected, exceptions } = analysis;
  return (
    <li className="relative grid gap-x-[var(--grid-gap)] gap-y-3 border-b border-rule py-5 lg:grid-cols-[minmax(10rem,13rem)_minmax(0,1fr)_minmax(13rem,16rem)] 3xl:grid-cols-[minmax(10rem,13rem)_minmax(0,1.15fr)_minmax(0,1fr)_minmax(13rem,16rem)]">
      <div className="space-y-1.5">
        <H className="flex items-baseline gap-x-2">
          <Link
            href={href}
            className="type-bill-number underline decoration-rule decoration-1 underline-offset-4 hover:decoration-ink"
          >
            {bill.identifier}
            <span className="sr-only">, {bill.session_id} session</span>
          </Link>
          <span aria-hidden="true" className="meta text-ink-muted">
            {bill.session_id}
          </span>
        </H>
        <p className={cn("type-label", isLaw ? "text-green" : "text-ink-muted")}>{isLaw ? "Law" : "Proposal"}</p>
      </div>

      {/* From 1920px the analysis gets its own column beside the summary, so a wide screen is read across. */}
      <div className="min-w-0 space-y-3 3xl:contents">
        <div className="space-y-1">
          <p className="measure">{keepLastWordsTogether(analysis.overview)}</p>
          <p className="measure type-official text-[0.9375rem] text-ink-muted">
            <span className="sr-only">Official caption: </span>
            <KeepTogether text={bill.caption} />
          </p>
        </div>
        <dl className="measure min-w-0 space-y-3 text-sm">
          {reasons.map(({ lens, impacts }) => (
            <div key={lens.id}>
              <dt className="font-medium">Why it matters{only ? "" : ` for ${lens.label.toLowerCase()}`}</dt>
              {impacts.map((impact, i) => (
                <dd key={i} className="mt-1">
                  <span className="type-label mr-2 text-ink-muted">{LEVEL_WORDS[impact.level].label}</span>
                  {keepLastWordsTogether(explainImpact(impact))}
                  {impact.condition && (
                    <span className="block text-ink-muted">Only if: {keepLastWordsTogether(impact.condition)}</span>
                  )}
                  <Sections sections={impact.sections} />
                </dd>
              ))}
            </div>
          ))}
          <div>
            <dt className="font-medium">Who could be affected</dt>
            <dd>
              <ul className="mt-1 space-y-1.5">
                {affected.slice(0, SHOWN).map((g, i) => (
                  <AffectedRow key={i} g={g} />
                ))}
              </ul>
              {affected.length > SHOWN && (
                <details className="mt-1">
                  <summary className="min-h-11 cursor-pointer py-2 font-medium">
                    {affected.length - SHOWN} more {affected.length - SHOWN === 1 ? "group" : "groups"}
                    <span className="sr-only"> affected by {bill.identifier}</span>
                  </summary>
                  <ul className="space-y-1.5">
                    {affected.slice(SHOWN).map((g, i) => (
                      <AffectedRow key={i} g={g} />
                    ))}
                  </ul>
                </details>
              )}
            </dd>
          </div>
          {exceptions.length > 0 && (
            <div>
              <dt className="font-medium">Exceptions and conditions</dt>
              <dd>
                <ul className="mt-1 space-y-1.5">
                  {exceptions.slice(0, 2).map((e, i) => (
                    <li key={i}>
                      {keepLastWordsTogether(e.text)}
                      <Sections sections={e.sections} />
                    </li>
                  ))}
                </ul>
                {analysis.exceptions_total > 2 && (
                  <p className="mt-1">
                    <Link href={`${href}#meaning`} className="link">
                      All {analysis.exceptions_total} on the bill page
                    </Link>
                  </p>
                )}
              </dd>
            </div>
          )}
          {also && also.length > 0 && (
            <div>
              <dt className="font-medium">Also filed under</dt>
              <dd>{also.map((i) => i.label).join(", ")}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="meta space-y-1.5 text-ink-muted">
        <p>
          <StatusStamp status={bill.status} />
        </p>
        <p className="text-ink">{STANDING_LABELS[standing]}</p>
        {bill.last_action_text && bill.last_action_date ? (
          <p>
            {actionWords(bill.last_action_text)}, {formatDate(bill.last_action_date)}
          </p>
        ) : (
          bill.filed_date && <p>Filed {formatDate(bill.filed_date)}</p>
        )}
        {bill.last_synced_at && <p>Record last confirmed {formatTimestampDate(bill.last_synced_at)}</p>}
        <p>
          <a href={billSourceUrl(bill)} className="link text-ink">
            Official source<span className="sr-only">: {bill.identifier} on Texas Legislature Online</span>
          </a>
        </p>
      </div>
    </li>
  );
}

function AffectedRow({ g }: { g: { group: string; effect: string; basis: "stated" | "inferred"; sections: string[] } }) {
  return (
    <li>
      <span className="font-medium">{g.group}</span>
      {": "}
      {keepLastWordsTogether(g.effect)}
      {g.basis === "inferred" && <span className="text-ink-muted"> (reasoned from the text, not stated in it)</span>}
      <Sections sections={g.sections} />
    </li>
  );
}
