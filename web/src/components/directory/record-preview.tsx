import Link from "next/link";
import { MetaList } from "@/components/admin/page-header";
import { StatusStamp } from "@/components/admin/status-stamp";
import { StageTimeline } from "@/components/admin/stage-timeline";
import { cleanActionText } from "@/components/admin/index-row";
import { Attribution } from "@/components/explanations/explanation-frame";
import {
  SummaryStaleNote,
  type SummaryContent,
} from "@/components/summary-view";
import type { BillPreview } from "@/lib/bills";
import { formatDate } from "@/lib/format";
import { recordFreshness } from "@/lib/freshness";
import {
  STANDING_LABELS,
  isSimpleOrConcurrentResolution,
  legalStanding,
} from "@/lib/help/status-guidance";
import { memberLabel } from "@/lib/members";
import { keepLastWordsTogether } from "@/lib/typography";
import { billSlug } from "@/lib/search-params";
import { PROPOSED_EXPLANATION, billStepIndex, statusExplanation } from "@/lib/status";

const AUTHORS_SHOWN = 4;

/**
 * The record preview: the right seven columns of the directory on desktop, a card
 * (white, 16px corners) holding an A02 case record sheet. Rows ruled in ink: the identifier and caption, where the
 * bill stands (stamp askew, stage checkboxes), the reviewed overview when one
 * exists, then definition rows. Everything links onward to the full record;
 * nothing here replaces it.
 */
export function RecordPreview({ preview, headline = null }: { preview: BillPreview; headline?: string | null }) {
  const { bill, authors, summary } = preview;
  const href = `/bills/${bill.session_id}/${billSlug(bill.bill_type, bill.bill_number)}`;
  const standing = legalStanding(bill.status, bill.bill_type);
  const step = billStepIndex(bill.status);
  const billLike = !isSimpleOrConcurrentResolution(bill.bill_type);
  const overview = summary
    ? (summary.content as SummaryContent).overview?.text
    : null;
  const latest = bill.last_action_text
    ? cleanActionText(bill.last_action_text)
    : null;
  const freshness = recordFreshness({
    billSyncedAt: bill.last_synced_at,
    sessionCheckedAt: bill.session_checked_at,
    sessionEndDate: bill.session_end_date,
  });
  const authorNames = authors.map((a) =>
    memberLabel(a.display_name, a.party, a.district),
  );

  return (
    <article aria-labelledby="preview-heading" className="record-sheet record-card">
      <header className="record-sheet__row">
        <div className="record-sheet__cell gap-3 py-6">
          <p className="text-body text-ink-muted">{bill.session_name}</p>
          <h2 id="preview-heading" className="type-identifier tabular-nums">
            {bill.identifier}
          </h2>
          {headline && <p className="type-headline max-w-[var(--measure)]">{keepLastWordsTogether(headline)}</p>}
          <p className={headline ? "type-official max-w-[var(--measure)] text-ink-muted" : "type-caption max-w-[var(--measure)]"}>
            {keepLastWordsTogether(bill.caption ?? "")}
          </p>
          <p className="pt-2">
            <Link href={href} className="button px-5">
              See the full bill
              <span className="sr-only"> for {bill.identifier}</span>
            </Link>
          </p>
        </div>
      </header>

      <section aria-label="Where it stands" className="record-sheet__row">
        <div className="record-sheet__cell gap-3 py-6">
          <p className="flex flex-wrap items-center gap-x-3">
            <StatusStamp status={bill.status} size="lg" />
            <span className="font-medium">{STANDING_LABELS[standing]}</span>
          </p>
          {/* "Proposed, not law" already says it; repeat only an explanation that adds something. */}
          {statusExplanation(bill.status, bill.bill_type) !== PROPOSED_EXPLANATION && (
            <p className="measure text-ink-muted">
              {statusExplanation(bill.status, bill.bill_type)}
            </p>
          )}
          {billLike && step > 0 && (
            <StageTimeline
              step={step}
              stopped={
                bill.status === "vetoed" ||
                bill.status === "not_passed_session_ended"
              }
              enacted={standing === "enacted"}
            />
          )}
        </div>
      </section>

      {overview && summary && (
        <section
          aria-labelledby="preview-meaning"
          className="record-sheet__row"
        >
          <div className="record-sheet__cell gap-3 py-6">
            <h3 id="preview-meaning" className="type-section font-normal">
              Summary
            </h3>
            <p className="measure">{overview}</p>
            <Attribution
              provenance={{
                reviewedAt: summary.reviewed_at,
                versionDescription: summary.version_description,
              }}
            />
            <SummaryStaleNote
              staleSince={freshness.stale ? freshness.checkedAt : null}
            />
          </div>
        </section>
      )}

      <div className="record-sheet__row">
        <div className="record-sheet__cell pt-2 pb-4">
          <MetaList
            items={[
              ...(bill.filed_date
                ? [
                    {
                      label: "Filed",
                      value: (
                        <span className="meta">
                          {formatDate(bill.filed_date)}
                        </span>
                      ),
                    },
                  ]
                : []),
              ...(latest
                ? [
                    {
                      label: "Latest action",
                      value: (
                        <>
                          <span className="meta">
                            {formatDate(bill.last_action_date)}
                          </span>{" "}
                          · {latest}
                        </>
                      ),
                    },
                  ]
                : []),
              ...(authorNames.length
                ? [
                    {
                      label: authors.some((a) => a.role === "sponsor")
                        ? "Authors and sponsors"
                        : "Authors",
                      value:
                        authorNames.length > AUTHORS_SHOWN
                          ? `${authorNames.slice(0, AUTHORS_SHOWN).join(", ")} and ${authorNames.length - AUTHORS_SHOWN} more`
                          : authorNames.join(", "),
                    },
                  ]
                : []),
              {
                label: "On record",
                value: (
                  <>
                    <span className="meta">{preview.actionCount}</span> official
                    action
                    {preview.actionCount === 1 ? "" : "s"} ·{" "}
                    <span className="meta">{preview.versionCount}</span> text
                    version
                    {preview.versionCount === 1 ? "" : "s"}
                  </>
                ),
              },
            ]}
            className="[&>div:last-child]:border-b-0"
          />
        </div>
      </div>
    </article>
  );
}
