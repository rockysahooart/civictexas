import Link from "next/link";
import { SystemNotice } from "@/components/admin/system-notice";
import { HelpNote } from "@/components/help/help-note";
import { OFFICIAL_SITE } from "@/config/brand";
import { COVERAGE } from "@/config/coverage";

export default function BillNotFound() {
  return (
    <div className="space-y-4">
      <h1 className="type-title">Bill not in our index</h1>
      <SystemNotice title="We don't have a record for this address">
        <p>
          This site holds {COVERAGE.short}, so the bill may still exist. Check{" "}
          <a href={OFFICIAL_SITE.url} className="link">
            {OFFICIAL_SITE.name}
          </a>{" "}
          or{" "}
          <Link href="/bills" className="link">
            search the bills we have
          </Link>
          .
        </p>
      </SystemNotice>
      <HelpNote id="system.coverage" />
    </div>
  );
}
