import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { SectionModule } from "@/components/admin/lane-list";
import { StatusStamp } from "@/components/admin/status-stamp";
import { KeepTogether } from "@/components/keep-together";
import { DataUnavailable } from "@/components/notices";
import { TRANSPARENCY } from "@/config/brand";
import { folderKicker } from "@/config/folders";
import { DataUnavailableError } from "@/lib/db";
import { AWAITING_REASONS, CRITERIA, type AwaitingReason } from "@/lib/impact/eligibility";
import { LENSES, lensCounts, lensHasGroups, type BriefingIndex, type LensKind } from "@/lib/impact/lenses";
import { getImpactIndex } from "@/lib/impact/server";
import { billSlug } from "@/lib/search-params";
import { keepLastWordsTogether } from "@/lib/typography";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Awaiting impact analysis",
  description: "Bills in the record that are not yet in personalized briefings, and why.",
};

const n = (x: number) => x.toLocaleString("en-US");

async function load(): Promise<BriefingIndex | null> {
  try {
    return await getImpactIndex();
  } catch (error) {
    if (error instanceof DataUnavailableError) return null;
    throw error;
  }
}

/**
 * Every bill that the shared eligibility rule keeps out of personalized briefings, with the reason. The bills stay
 * in the register and search; this page says plainly how much of the record briefings cover.
 */
export default async function AwaitingPage() {
  const index = await load();
  if (!index) {
    return (
      <div className="doc-flow">
        <PageHeader kicker={folderKicker("/awaiting-impact-analysis")} title="Awaiting impact analysis" />
        <DataUnavailable />
      </div>
    );
  }
  const total = index.bills.length;
  const qualified = index.bills.filter((b) => b.eligible).length;
  const byReason = new Map<AwaitingReason, typeof index.bills>();
  for (const b of index.bills) {
    if (b.eligible || !b.awaiting) continue;
    if (!byReason.has(b.awaiting)) byReason.set(b.awaiting, []);
    byReason.get(b.awaiting)!.push(b);
  }
  const awaiting = total - qualified;
  const withSummary = AWAITING_REASONS.filter((r) => r.id !== "no_summary").flatMap((r) => byReason.get(r.id) ?? []);
  const pct = total > 0 ? Math.round((qualified / total) * 100) : 0;

  return (
    <div className="doc-flow">
      <div className="grid-page gap-y-[var(--space-stack)]">
        <div className="col-span-full lg:col-span-9 3xl:col-span-12">
          <PageHeader
            kicker={folderKicker("/awaiting-impact-analysis")}
            title="Awaiting impact analysis"
            lead={keepLastWordsTogether(
              `Personalized briefings include only bills whose reviewed summary says who they affect and how, citing the bill text. ${n(qualified)} of the ${n(total)} bills in the record (${pct}%) meet that bar today. The other ${n(awaiting)} are accounted for here by reason, and every one is still in the register and search.`,
            )}
          />
        </div>
      </div>

      <div className="parallel">
        <SectionModule
          id="coverage"
          title="Coverage today"
          note={
            <p>
              A bill joins briefings automatically once a summary that meets every requirement is approved, and leaves
              them when the Legislature publishes new text, until that text is summarized.
            </p>
          }
        >
          <table className="w-full max-w-[48rem] border-b border-ink text-sm">
            <caption className="sr-only">Bills by eligibility for personalized briefings</caption>
            <thead>
              <tr className="border-b border-rule text-left">
                <th scope="col" className="type-label py-2 pr-3 text-ink-muted">
                  Bills
                </th>
                <th scope="col" className="type-label py-2 text-right text-ink-muted">
                  Count
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-rule align-baseline">
                <th scope="row" className="py-2.5 pr-3 text-left font-semibold">
                  In personalized briefings
                </th>
                <td className="meta py-2.5 text-right">{n(qualified)}</td>
              </tr>
              {AWAITING_REASONS.map((r) => (
                <tr key={r.id} className="border-b border-rule align-baseline last:border-b-0">
                  <th scope="row" className="py-2.5 pr-3 text-left font-normal">
                    {r.label}
                    <span className="block text-xs leading-[1.45] text-ink-muted">{r.text}</span>
                  </th>
                  <td className="meta py-2.5 text-right">{n(byReason.get(r.id)?.length ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </SectionModule>

        <SectionModule
          id="requirements"
          title="What a bill needs"
          note={
            <p>
              All of it comes from one reviewed summary of the bill’s current text.{" "}
              <Link href={`${TRANSPARENCY.path}#personalization`} className="link">
                How briefings work
              </Link>
            </p>
          }
        >
          <ol className="measure list-decimal space-y-1.5 pl-5">
            {CRITERIA.map((c) => (
              <li key={c.id}>{c.label}</li>
            ))}
          </ol>
        </SectionModule>

        <SectionModule
          id="by-topic"
          title="By circumstance and profession"
          note={
            <p>
              Awaiting counts use the subjects the Legislature filed each bill under. That is enough to say a bill is
              related, not that it affects anyone, so these bills are counted here and not shown in briefings.
            </p>
          }
        >
          <div className="grid gap-x-[var(--grid-gap)] gap-y-8 md:grid-cols-2">
            {(["circumstances", "professions"] as LensKind[]).map((kind) => (
              <LensTable key={kind} kind={kind} index={index} />
            ))}
          </div>
        </SectionModule>

        <SectionModule
          id="summarized"
          title="Summarized, not yet in briefings"
          note={<p>These bills have a reviewed summary on their page; it doesn’t yet meet every requirement above.</p>}
        >
          {withSummary.length === 0 ? (
            <p>None.</p>
          ) : (
            <ul className="border-t border-rule">
              {withSummary.map((b) => (
                <li
                  key={`${b.session_id}-${b.identifier}`}
                  className="grid gap-x-[var(--grid-gap)] gap-y-1 border-b border-rule py-3 md:grid-cols-[minmax(7rem,9rem)_minmax(0,1fr)_minmax(10rem,14rem)]"
                >
                  <Link href={`/bills/${b.session_id}/${billSlug(b.bill_type, b.bill_number)}`} className="type-bill-number link">
                    {b.identifier}
                    <span className="sr-only">, {b.session_id} session</span>
                  </Link>
                  <span className="measure type-official text-[0.9375rem]">
                    <KeepTogether text={b.caption} />
                  </span>
                  <span className="meta space-y-1 text-ink-muted">
                    <StatusStamp status={b.status} />
                    <span className="block">{keepLastWordsTogether(AWAITING_REASONS.find((r) => r.id === b.awaiting)?.label ?? "")}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionModule>

        <SectionModule
          id="unsummarized"
          title="No reviewed summary yet"
          note={<p>Each has its official record, status and text in the register.</p>}
        >
          <p className="measure">
            {keepLastWordsTogether(
              `${n(byReason.get("no_summary")?.length ?? 0)} bills have no reviewed summary yet. Summaries are written and reviewed in batches, so these bills are not in briefings.`,
            )}
          </p>
          <p>
            <Link href="/bills" className="link">
              Browse or search every bill in the register
            </Link>
          </p>
        </SectionModule>
      </div>
    </div>
  );
}

function LensTable({ kind, index }: { kind: LensKind; index: BriefingIndex }) {
  const counts = lensCounts(index.bills, index.subjects, kind);
  return (
    <table className="w-full border-b border-ink text-sm">
      <caption className="type-label pb-2 text-left text-ink-muted">{kind === "circumstances" ? "My life" : "My profession"}</caption>
      <thead>
        <tr className="border-b border-rule text-left">
          <th scope="col" className="type-label py-2 pr-3 font-normal text-ink-muted">
            {kind === "circumstances" ? "Circumstance" : "Profession"}
          </th>
          <th scope="col" className="type-label py-2 pr-3 text-right font-normal text-ink-muted">
            In briefings
          </th>
          <th scope="col" className="type-label py-2 text-right font-normal text-ink-muted">
            Related, awaiting
          </th>
        </tr>
      </thead>
      <tbody>
        {LENSES[kind].map((lens) => (
          <tr key={lens.id} className="border-b border-rule align-baseline last:border-b-0">
            <th scope="row" className="py-2 pr-3 text-left font-normal">
              {lens.label}
              {!lensHasGroups(lens) && (
                <span className="block text-xs text-ink-muted">Not yet a group in the impact analysis</span>
              )}
            </th>
            <td className="meta py-2 pr-3 text-right">{n(counts[lens.id].qualified)}</td>
            <td className="meta py-2 text-right">{n(counts[lens.id].awaiting)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
