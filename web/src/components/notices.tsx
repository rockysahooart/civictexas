import Link from "next/link";
import { SystemNotice } from "@/components/admin/system-notice";
import { HelpNote } from "@/components/help/help-note";
import { OFFICIAL_SITE } from "@/config/brand";
import { formatDateTime, isStale, relativeAge, staleAfterHours } from "@/lib/format";

export function StaleNotice({ lastSynced }: { lastSynced: Date | null }) {
  if (!isStale(lastSynced)) return null;
  return (
    <div className="space-y-2">
      <SystemNotice tone="warning" title="This record may be out of date">
        <p>
          It was last checked against the official source{" "}
          {lastSynced ? `${relativeAge(lastSynced)} (${formatDateTime(lastSynced)})` : "at an unknown time"}, longer than
          our {staleAfterHours()}-hour target. The official record may have newer actions.
        </p>
      </SystemNotice>
      <HelpNote id="system.stale" />
    </div>
  );
}

export function DataUnavailable() {
  return (
    <div className="space-y-2">
      <SystemNotice tone="error" role="alert" title="Legislative data is unavailable right now">
        <p>
          We couldn&apos;t reach our database. Every bill is still available on{" "}
          <a href={OFFICIAL_SITE.url} className="link">
            {OFFICIAL_SITE.name}
          </a>
          , the official source. You can also reload this page in a few minutes.
        </p>
      </SystemNotice>
      <HelpNote id="system.unavailable">
        <p>
          What still works: the <Link href="/methodology" className="link">methodology</Link> and{" "}
          <Link href="/about" className="link">about</Link> pages, and the official site above.
        </p>
      </HelpNote>
    </div>
  );
}

/** Coverage is a real limitation, so it stays visible with Help Mode off. */
export function CoverageNotice({ className }: { className?: string }) {
  return (
    <div className={className}>
      <p className="border-l-4 border-accent bg-surface px-4 py-2.5 text-sm">
        <span className="filing-label mr-2 text-accent-deep">Coverage</span>
        Bills filed for the 90th Legislature (2027) and a small sample of the 89th. Updated from official records every
        few hours, not in real time.
      </p>
      <HelpNote id="system.coverage" className="mt-2" />
    </div>
  );
}
