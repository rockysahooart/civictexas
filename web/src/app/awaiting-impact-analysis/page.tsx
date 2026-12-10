import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { SectionModule } from "@/components/admin/lane-list";
import { StatusStamp } from "@/components/admin/status-stamp";
import { KeepTogether } from "@/components/keep-together";
import { DataUnavailable } from "@/components/notices";
import { More } from "@/components/more";
import { TRANSPARENCY } from "@/config/brand";
import { DataUnavailableError } from "@/lib/db";
import { AWAITING_REASONS, CRITERIA, type AwaitingReason } from "@/lib/impact/eligibility";
import { FACETS, INDUSTRIES, type Choice } from "@/lib/impact/choices";
import { matchChoices } from "@/lib/impact/edition";
import { isEligible, lensCounts, type BriefingIndex } from "@/lib/impact/lenses";
import { getImpactIndex } from "@/lib/impact/server";
import { billSlug } from "@/lib/search-params";
import { keepLastWordsTogether } from "@/lib/typography";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bills not yet analyzed",
  description: "Bills we haven’t analyzed yet for who they’re relevant to, and why.",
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
 * Every bill that the shared eligibility rule keeps off the front page, with the reason. The bills stay
 * in the register and search; this page says plainly how much of the record the front page covers.
 */
export default async function AwaitingPage() {
  const index = await load();
  if (!index) {
    return (
      <div className="doc-flow">
        <PageHeader title="Bills not yet analyzed" />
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
        <div className="col-span-full lg:col-span-8">
          <PageHeader
            title="Bills not yet analyzed"
            lead={keepLastWordsTogether(
              `We’ve analyzed ${n(qualified)} of the ${n(total)} bills on this site (${pct}%). Only analyzed bills appear on For you. The other ${n(awaiting)} are counted here, and every bill is in All bills.`,
            )}
          />
        </div>
      </div>

      <div className="parallel">
        <SectionModule
          id="coverage"
          title="Where things stand"
          note={
            <p>
              A bill appears on For you once its summary is approved. If the Legislature changes the bill&apos;s text, it
              leaves until the new text is summarized.
            </p>
          }
        >
          <table className="w-full max-w-[var(--measure-wide)] border-b border-ink text-body">
            <caption className="sr-only">Bills by whether they’ve been analyzed</caption>
            <thead>
              <tr className="border-b border-rule text-left">
                <th scope="col" className="py-2 pr-3 font-medium text-ink-muted">
                  Bills
                </th>
                <th scope="col" className="py-2 text-right font-medium whitespace-nowrap text-ink-muted">
                  How many
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-rule align-baseline">
                <th scope="row" className="py-2.5 pr-3 text-left font-medium">
                  Analyzed, on For you
                </th>
                <td className="meta py-2.5 text-right">{n(qualified)}</td>
              </tr>
              {AWAITING_REASONS.map((r) => (
                <tr key={r.id} className="border-b border-rule align-baseline last:border-b-0">
                  <th scope="row" className="py-2.5 pr-3 text-left font-normal">
                    {r.label}
                    <span className="block text-body text-ink-muted">{r.text}</span>
                  </th>
                  <td className="meta py-2.5 text-right">{n(byReason.get(r.id)?.length ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </SectionModule>

        <SectionModule
          id="requirements"
          title="What an analyzed bill has"
          note={
            <p>
              We only say a bill is relevant to you when its summary shows who and how, citing the bill text. All of it
              comes from one reviewed summary of the bill’s current text.{" "}
              <Link href={`${TRANSPARENCY.path}#personalization`} className="link">
                How For you works
              </Link>
            </p>
          }
        >
          <ul className="measure list-disc space-y-1.5 pl-5">
            {CRITERIA.map((c) => (
              <li key={c.id}>{c.label}</li>
            ))}
          </ul>
        </SectionModule>

        <SectionModule
          id="by-topic"
          title="By interest"
          note={
            <p>
              A bill counts for an interest when its summary says, citing the bill text, what it would mean for that group. A job
              includes its field. &ldquo;Related&rdquo; counts use the Legislature&apos;s topics, which show a bill is on a
              related subject, not that it applies to anyone.
            </p>
          }
        >
          {/* Two long tables: one step away, as a continuation of the note above. */}
          <More label="Show the count for each interest" less="Hide the counts">
            <div className="grid gap-x-[var(--grid-gap)] gap-y-8 md:grid-cols-2">
              {(["life", "work"] as const).map((kind) => (
                <ChoiceTable key={kind} kind={kind} index={index} />
              ))}
            </div>
          </More>
        </SectionModule>

        <SectionModule
          id="summarized"
          title="Summarized, not yet on For you"
          note={<p>These bills have a summary on their page, but it doesn’t yet have everything listed above.</p>}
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
                  <Link href={`/bills/${b.session_id}/${billSlug(b.bill_type, b.bill_number)}`} className="type-bill-number toc-link">
                    {b.identifier}
                    <span className="sr-only">, {b.session_id} session</span>
                  </Link>
                  <span className="measure type-official text-body">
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
          title="No summary yet"
          note={<p>Each one still has its official record, status and text.</p>}
        >
          <p className="measure">
            {keepLastWordsTogether(
              `${n(byReason.get("no_summary")?.length ?? 0)} bills don’t have a summary yet. We write and review summaries in batches.`,
            )}
          </p>
          <p>
            <Link href="/bills" className="link">
              Search all bills
            </Link>
          </p>
        </SectionModule>
      </div>
    </div>
  );
}

function ChoiceTable({ kind, index }: { kind: "life" | "work"; index: BriefingIndex }) {
  const eligible = index.bills.filter(isEligible);
  const lensKind = kind === "life" ? "circumstances" : "professions";
  const counts = lensCounts(index.bills, index.subjects, lensKind);
  const rows: { choice: Choice; group: string; indent: boolean }[] =
    kind === "life"
      ? FACETS.flatMap((f) => f.choices.map((choice) => ({ choice, group: f.label, indent: false })))
      : INDUSTRIES.flatMap(({ choice, occupations }) => [
          { choice, group: choice.label, indent: false },
          ...occupations.map((o) => ({ choice: o, group: choice.label, indent: true })),
        ]);
  return (
    <table className="w-full border-b border-ink text-body">
      <caption className="pb-2 text-left font-medium">{kind === "life" ? "Your life" : "Your work"}</caption>
      <thead>
        <tr className="border-b border-rule text-left">
          <th scope="col" className="py-2 pr-3 font-medium text-ink-muted">
            Interest
          </th>
          <th scope="col" className="py-2 pr-3 text-right font-medium text-ink-muted">
            Analyzed
          </th>
          <th scope="col" className="py-2 text-right font-medium text-ink-muted">
            Related, not yet&nbsp;analyzed
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ choice, indent }) => (
          <tr key={choice.id} className="border-b border-rule align-baseline last:border-b-0">
            <th scope="row" className={indent ? "py-2 pr-3 pl-4 text-left font-normal text-ink-muted" : "py-2 pr-3 text-left font-normal"}>
              {keepLastWordsTogether(choice.label)}
            </th>
            <td className="meta py-2 pr-3 text-right">{n(matchChoices(eligible, [choice.id]).length)}</td>
            <td className="meta py-2 text-right">{choice.lens && !indent ? n(counts[choice.lens]?.awaiting ?? 0) : "–"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
