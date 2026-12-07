import Link from "next/link";
import { SystemNotice } from "@/components/admin/system-notice";
import { HelpNote } from "@/components/help/help-note";
import { OFFICIAL_SITE, TRANSPARENCY } from "@/config/brand";
import { COVERAGE } from "@/config/coverage";
import { formatDateTime, relativeAge } from "@/lib/format";
import type { RecordFreshness } from "@/lib/freshness";

/** Shown only when a record hasn't been confirmed against the official source within the target. */
export function StaleNotice({ freshness }: { freshness: RecordFreshness }) {
  if (!freshness.stale) return null;
  const { checkedAt } = freshness;
  return (
    <div className="space-y-2">
      <SystemNotice tone="warning" title="This record may be out of date">
        <p>
          Last checked against the official source{" "}
          {checkedAt ? `${relativeAge(checkedAt)} (${formatDateTime(checkedAt)})` : "at an unknown time"}. We usually check{" "}
          {COVERAGE.frequency}. The official page may have newer actions.
        </p>
      </SystemNotice>
      <HelpNote id="system.stale" />
    </div>
  );
}

export function DataUnavailable() {
  return (
    <div className="space-y-2">
      <SystemNotice tone="error" role="alert" title="We can’t load the bills right now">
        <p>
          This is a problem on our side. The official records are fine, and every bill is on{" "}
          <a href={OFFICIAL_SITE.url} className="link">
            {OFFICIAL_SITE.name}
          </a>
          .
        </p>
        <p>
          Please try again in a few minutes.
        </p>
        {/* An empty href reloads the current address, query included. */}
        <p>
          <a href="" className="button mt-1 inline-flex">
            Try again
          </a>
        </p>
      </SystemNotice>
      <HelpNote id="system.unavailable" />
    </div>
  );
}

/** Coverage is a real limitation, so it stays visible with Help Mode off. */
export function CoverageNotice({ className, checked }: { className?: string; checked?: string }) {
  return (
    <div className={className}>
      <p className="measure text-body text-ink-muted">
        {COVERAGE.sessions} Updated {COVERAGE.frequency}.{checked ? ` ${checked}.` : ""}{" "}
        <Link href={`${TRANSPARENCY.path}#coverage`} className="link">
          What&apos;s included
        </Link>
      </p>
    </div>
  );
}
