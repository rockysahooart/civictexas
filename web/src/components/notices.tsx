import Link from "next/link";
import { SystemNotice } from "@/components/admin/system-notice";
import { HelpNote } from "@/components/help/help-note";
import { OFFICIAL_SITE, TRANSPARENCY } from "@/config/brand";
import { COVERAGE } from "@/config/coverage";
import { formatDateTime, isStale, relativeAge, staleAfterHours } from "@/lib/format";

export function StaleNotice({ lastSynced }: { lastSynced: Date | null }) {
  if (!isStale(lastSynced)) return null;
  return (
    <div className="space-y-2">
      <SystemNotice tone="warning" title="This record may be out of date">
        <p>
          We last checked it against the official source{" "}
          {lastSynced ? `${relativeAge(lastSynced)} (${formatDateTime(lastSynced)})` : "at an unknown time"}, longer than
          our {staleAfterHours()}-hour target. Everything below is as of that check; the official page linked under
          Sources may have newer actions.
        </p>
      </SystemNotice>
      <HelpNote id="system.stale" />
    </div>
  );
}

export function DataUnavailable() {
  return (
    <div className="space-y-2">
      <SystemNotice tone="error" role="alert" title="Legislative records can't be loaded right now">
        <p>
          This is a problem on our side; the official records are not affected. Every bill is available on{" "}
          <a href={OFFICIAL_SITE.url} className="link">
            {OFFICIAL_SITE.name}
          </a>
          .
        </p>
        <p>
          Try again in a few minutes. Meanwhile, <Link href={TRANSPARENCY.path} className="link">{TRANSPARENCY.label}</Link>{" "}
          and <Link href="/about" className="link">About</Link> still work.
        </p>
        {/* An empty href reloads the current address, query included. */}
        <p>
          <a href="" className="button mt-1 inline-flex">
            Reload this page
          </a>
        </p>
      </SystemNotice>
      <HelpNote id="system.unavailable" />
    </div>
  );
}

/** Coverage is a real limitation, so it stays visible with Help Mode off. */
export function CoverageNotice({ className }: { className?: string }) {
  return (
    <div className={className}>
      <p className="border-l-4 border-accent bg-surface px-4 py-2.5 text-sm [overflow-wrap:anywhere]">
        <span className="filing-label mr-2 text-accent-deep">Coverage</span>
        {COVERAGE.sessions} Checked against official records {COVERAGE.frequency}, not in real time.{" "}
        <Link href={`${TRANSPARENCY.path}#coverage`} className="link">
          What&apos;s included
        </Link>
      </p>
      <HelpNote id="system.coverage" className="mt-2" />
    </div>
  );
}
