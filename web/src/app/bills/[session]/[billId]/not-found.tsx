import Link from "next/link";
import { SystemNotice } from "@/components/admin/system-notice";
import { HelpNote } from "@/components/help/help-note";
import { OFFICIAL_SITE } from "@/config/brand";

export default function BillNotFound() {
  return (
    <div className="space-y-4">
      <h1 className="text-3xl">Bill not in our index</h1>
      <SystemNotice title="We don't have a record for this address">
        <p>
          We hold the 90th Legislature and only a sample of the 89th, so the bill may still exist. Check{" "}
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
