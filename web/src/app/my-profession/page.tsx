import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { BriefingApp } from "@/components/briefing/briefing-app";
import { HelpNote } from "@/components/help/help-note";
import { CoverageNotice } from "@/components/notices";
import { folderKicker } from "@/config/folders";

export const metadata: Metadata = {
  title: "My profession",
  description: "Texas legislation that could affect your occupation and industry, grouped by licensing, regulation, pay, compliance and taxes.",
};

export default function MyProfessionPage() {
  return (
    <div className="doc-flow">
      <div className="grid-page gap-y-[var(--space-stack)]">
        <div className="col-span-full lg:col-span-9 3xl:col-span-12">
          <PageHeader
            kicker={folderKicker("/my-profession")}
            title="Legislation that could affect your work"
            lead="Choose your field. Bills whose reviewed analysis names your occupation or business are grouped by what they concern: licensing, industry rules, pay, compliance, taxes and operations."
            meta={<CoverageNotice />}
          />
        </div>
        <div className="help-only col-span-full space-y-3 lg:col-span-3 3xl:col-span-4">
          <HelpNote id="guide.briefing" />
        </div>
      </div>
      <BriefingApp kind="professions" />
    </div>
  );
}
