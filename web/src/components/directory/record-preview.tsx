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
import { billSlug } from "@/lib/search-params";
import { billStepIndex, statusExplanation } from "@/lib/status";

const AUTHORS_SHOWN = 4;

/**
 * The record preview: the right two-thirds of the directory on desktop. An
 * oversized identifier, the caption as a regular-weight headline, where the bill
 * stands, compact metadata and, when a reviewed summary exists, its overview.
 * Everything links onward to the full record; nothing here replaces it.
 */
export function RecordPreview({ preview }: { preview: BillPreview }) {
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
    <article
      aria-labelledby="preview-heading"
      className="space-y-[var(--space-group)]"
    >
      <header className="space-y-[var(--space-stack)]">
        <p className="meta text-ink-muted">{bill.session_name}</p>
        {/* Figma's bill identity at its 390px size: Plex SemiBold 56, Inter SemiBold 20. */}
        <h2
          id="preview-heading"
          className="font-meta text-[3.5rem] leading-none font-semibold tracking-[-0.04em] [word-spacing:-0.25em]"
        >
          {bill.identifier}
        </h2>
        <p className="type-caption max-w-[34ch] text-[1.25rem] leading-[1.3]">
          {bill.caption}
        </p>
        <p className="pt-[var(--space-stack)]">
          <Link href={href} className="button px-5">
            Open the full record
            <span className="sr-only"> of {bill.identifier}</span>
          </Link>
        </p>
      </header>

      <section
        aria-label="Where it stands"
        className="space-y-[var(--space-stack)]"
      >
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <StatusStamp status={bill.status} size="lg" />
        </p>
        <p className="type-record">{STANDING_LABELS[standing]}</p>
        <p className="measure text-sm leading-normal text-ink-muted">
          {statusExplanation(bill.status, bill.bill_type)}
        </p>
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
      </section>

      {overview && summary && (
        <section
          aria-labelledby="preview-meaning"
          className="space-y-[var(--space-stack)]"
        >
          <h3 id="preview-meaning" className="type-section">
            What does it mean?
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
        </section>
      )}

      <MetaList
        items={[
          ...(bill.filed_date
            ? [
                {
                  label: "Filed",
                  value: (
                    <span className="meta">{formatDate(bill.filed_date)}</span>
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
            label: "In the record",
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
      />
    </article>
  );
}
