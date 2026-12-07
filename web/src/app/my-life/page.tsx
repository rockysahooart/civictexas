import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { BriefingApp } from "@/components/briefing/briefing-app";
import { HelpNote } from "@/components/help/help-note";
import { CoverageNotice } from "@/components/notices";
import { folderKicker } from "@/config/folders";

export const metadata: Metadata = {
  title: "My life",
  description: "Texas legislation that could affect your household, costs, health, education and rights, from the official record.",
};

export default function MyLifePage() {
  return (
    <div className="doc-flow">
      <div className="grid-page gap-y-[var(--space-stack)]">
        <div className="col-span-full lg:col-span-9 3xl:col-span-12">
          <PageHeader
            kicker={folderKicker("/my-life")}
            title="Legislation that could affect your daily life"
            lead="Choose the parts of life you want to follow. Your briefing shows bills whose reviewed summary says, citing the text, who they affect and how, with their status and the Legislature’s own record."
            meta={<CoverageNotice />}
          />
        </div>
        <div className="help-only col-span-full space-y-3 lg:col-span-3 3xl:col-span-4">
          <HelpNote id="guide.briefing" />
        </div>
      </div>
      <BriefingApp kind="circumstances" />
    </div>
  );
}
