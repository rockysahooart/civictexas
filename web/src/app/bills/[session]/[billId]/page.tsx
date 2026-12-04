import type { Metadata } from "next";
import Link from "next/link";
import { TRANSPARENCY } from "@/config/brand";
import { OfficialPdf } from "@/components/admin/official-pdf";
import { notFound } from "next/navigation";
import { ActivityTimeline } from "@/components/admin/activity-timeline";
import { DossierNav } from "@/components/admin/dossier-nav";
import { FilingLabel } from "@/components/admin/filing-label";
import { FolderSection } from "@/components/admin/folder-section";
import { LegislatorList } from "@/components/admin/legislator-list";
import { SourceCitation } from "@/components/admin/source-citation";
import { StatusStamp } from "@/components/admin/status-stamp";
import { SystemNotice } from "@/components/admin/system-notice";
import { VersionNav } from "@/components/admin/version-nav";
import { CommitteeVotes, RecordVoteList } from "@/components/admin/vote-records";
import { BillText, BillTextLegend } from "@/components/bill-text";
import { HelpNote, HelpPanel } from "@/components/help/help-note";
import { Term } from "@/components/help/term";
import { DataUnavailable, StaleNotice } from "@/components/notices";
import { BackToResults } from "@/components/search-context";
import { SummaryView } from "@/components/summary-view";
import { getBill, getDocumentText, type BillPage } from "@/lib/bills";
import { DataUnavailableError } from "@/lib/db";
import { formatDate, formatDateTime, isStale } from "@/lib/format";
import { versionHelpId } from "@/lib/help/registry";
import {
  STANDING_LABELS,
  effectiveDateExplanation,
  effectiveDateInfo,
  isJointResolution,
  statusGuidance,
} from "@/lib/help/status-guidance";
import { parseBillSlug } from "@/lib/search-params";
import { BILL_STEPS, billStepIndex, statusExplanation } from "@/lib/status";
import { cn } from "@/lib/utils";
import { ReportForm } from "./report-form";

export const dynamic = "force-dynamic";

type Params = { session: string; billId: string };

const VISIBLE_ACTIONS = 10;
const ACTOR: Record<string, string> = { house: "House", senate: "Senate", executive: "Governor", other: "" };

async function load(params: Params): Promise<BillPage | null | "unavailable"> {
  const parsed = parseBillSlug(params.billId);
  if (!parsed || !/^\d{2,3}(R|\d)$/.test(params.session)) return null;
  try {
    return await getBill(params.session, parsed.billType, parsed.number);
  } catch (error) {
    if (error instanceof DataUnavailableError) return "unavailable";
    throw error;
  }
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const p = await params;
  const parsed = parseBillSlug(p.billId);
  return { title: parsed ? `${parsed.billType} ${parsed.number} (${p.session})` : "Bill" };
}

const SUBJECTS_SHOWN = 8;

function SubjectChip({ subject }: { subject: string }) {
  return (
    <li>
      <Link
        href={`/bills?topic=${encodeURIComponent(subject)}`}
        className="inline-flex min-h-11 items-center border border-control bg-surface px-2.5 text-sm no-underline hover:bg-folder"
      >
        {subject.replace(/\s*\([A-Z]\d+\)$/, "")}
      </Link>
    </li>
  );
}

/** Subjects link to the index filtered by that subject. Long lists show the first few. */
function SubjectList({ subjects }: { subjects: string[] }) {
  const head = subjects.slice(0, SUBJECTS_SHOWN);
  const rest = subjects.slice(SUBJECTS_SHOWN);
  return (
    <div className="space-y-1.5">
      <ul className="flex flex-wrap gap-1.5">
        {head.map((s) => (
          <SubjectChip key={s} subject={s} />
        ))}
      </ul>
      {rest.length > 0 && (
        <details>
          <summary className="min-h-11 py-2 text-sm font-semibold">Show {rest.length} more subjects</summary>
          <ul className="flex flex-wrap gap-1.5">
            {rest.map((s) => (
              <SubjectChip key={s} subject={s} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export default async function BillDetailPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<{ version?: string }>;
}) {
  const [p, sp] = await Promise.all([params, searchParams]);
  const data = await load(p);
  if (data === "unavailable") return <DataUnavailable />;
  if (!data) notFound();

  const { bill, sponsors, actions, committees, floorVotes, versions, fiscalNotes, summaries } = data;
  const hasMemberVotes = floorVotes.some((v) => v.records.length > 0);
  const selected =
    versions.find((v) => v.version_code === sp.version?.toUpperCase()) ?? versions[versions.length - 1] ?? null;
  const text = selected?.document_id ? await getDocumentText(selected.document_id) : null;
  const isBillLike = !["HR", "SR", "HCR", "SCR"].includes(bill.bill_type);
  const hasMemberDetails = sponsors.some((s) => s.party || s.district);
  const lastAction = actions[actions.length - 1];
  const newestFirst = [...actions].reverse();
  const guidance = statusGuidance({
    status: bill.status,
    billType: bill.bill_type,
    hasText: Boolean(text),
    hasFiscalNote: fiscalNotes.length > 0,
    hasRecordVotes: floorVotes.length > 0 && !hasMemberVotes,
    stale: isStale(bill.last_synced_at),
  });
  const effective = effectiveDateInfo(guidance.standing, actions);
  const effectiveText = effectiveDateExplanation(effective);
  const hasVotes = committees.length > 0 || floorVotes.length > 0;
  const step = billStepIndex(bill.status);
  const stopped = bill.status === "vetoed" || bill.status === "not_passed_session_ended";

  const sections = [
    { id: "status", label: "Status" },
    { id: "people", label: "Legislators" },
    ...(hasVotes ? [{ id: "votes", label: "Votes" }] : []),
    { id: "history", label: "History" },
    { id: "text", label: "Documents" },
    { id: "sources", label: "Sources" },
  ];

  return (
    <article className="space-y-8">
      <BackToResults />

      {/* 1–4: identity, status, latest action, caption */}
      <header id="status" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b-2 border-ink pb-3">
          <div>
            <FilingLabel>
              {bill.session_name} · Filed in the {bill.chamber === "house" ? "House" : "Senate"}
            </FilingLabel>
            <h1 className="mt-1 font-meta text-4xl font-semibold tracking-tight sm:text-5xl">{bill.identifier}</h1>
          </div>
          <StatusStamp status={bill.status} size="lg" />
        </div>

        <div className="space-y-1">
          <FilingLabel>
            Official <Term id="term.caption">caption</Term>
            {bill.caption_version ? ` · ${bill.caption_version} version` : ""}
          </FilingLabel>
          <p className="max-w-3xl font-document text-lg leading-relaxed sm:text-xl">{bill.caption}</p>
        </div>


        <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
          <div className="space-y-3">
            <p className="font-semibold">{STANDING_LABELS[guidance.standing]}</p>
            <p className="max-w-prose">{statusExplanation(bill.status, bill.bill_type)}</p>
            {bill.status_date && <p className="meta text-ink-muted">Status as of {formatDate(bill.status_date)}</p>}

            {isBillLike && step > 0 && (
              <ol aria-label="Legislative progress" className="grid grid-cols-4 border border-rule-strong">
                {BILL_STEPS.map((s, i) => {
                  const pos = i + 1;
                  const reached = pos <= step;
                  const current = pos === step;
                  return (
                    <li
                      key={s.key}
                      className={cn(
                        "min-w-0 border-r border-rule px-1.5 py-2 text-center text-[0.75rem] leading-tight [overflow-wrap:anywhere] [hyphens:auto] last:border-r-0 sm:text-sm",
                        reached ? (current && stopped ? "bg-surface-sunken font-semibold" : current ? "bg-folder font-semibold" : "bg-surface") : "text-ink-muted",
                      )}
                    >
                      <span aria-hidden="true" className="block font-meta text-[0.625rem]">
                        {reached ? "■" : "□"}
                      </span>
                      {s.label}
                      <span className="sr-only">{current ? " (current stage)" : reached ? " (reached)" : " (not reached)"}</span>
                    </li>
                  );
                })}
              </ol>
            )}

            {lastAction && (
              <div className="border-l-4 border-ink bg-surface px-3 py-2">
                <FilingLabel>Latest official action</FilingLabel>
                <p>
                  <span className="meta">{formatDate(lastAction.action_date)}</span>
                  {ACTOR[lastAction.actor] ? ` · ${ACTOR[lastAction.actor]}` : ""} · {lastAction.description}
                  {lastAction.comment && <span className="meta text-ink-muted"> — {lastAction.comment}</span>}
                </p>
              </div>
            )}

            {guidance.standing === "enacted" && effectiveText && (
              <div className="border-l-4 border-green bg-success px-3 py-2 text-success-ink">
                <FilingLabel className="text-success-ink">
                  <Term id="term.effective-date">Effective date</Term>
                </FilingLabel>
                <p className="text-sm">{effectiveText}</p>
              </div>
            )}
            {isJointResolution(bill.bill_type) && (
              <p className="text-sm">
                This is a <Term id="term.joint-resolution">joint resolution</Term>: a proposed amendment to the Texas
                Constitution. It never goes to the Governor and takes effect only if voters approve it.
              </p>
            )}
          </div>

          <HelpNote id="guide.status" className="self-start">
            <p>
              <strong>Where this stands:</strong> {guidance.stage}. {guidance.stageExplanation}
            </p>
            {guidance.missing.length > 0 && (
              <>
                <p className="font-semibold">Not in this record:</p>
                <ul className="ml-4 list-disc">
                  {guidance.missing.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </>
            )}
          </HelpNote>
        </div>

        <StaleNotice lastSynced={bill.last_synced_at} />
      </header>

      <DossierNav items={sections} />

      {/* 5: legislators */}
      <FolderSection id="people" title="Legislators and subjects" label="01">
        <LegislatorList sponsors={sponsors} />
        {hasMemberDetails && (
          <p className="text-sm text-ink-muted">
            Party and district for the {bill.session_name.split(",")[0]} are from Open States and are not part of the
            official bill record.
          </p>
        )}
        <HelpNote id="system.party-district" />
        {bill.subjects.length > 0 && (
          <div className="space-y-1.5">
            <FilingLabel>
              <Term id="term.subjects">Subjects</Term> ({bill.subjects.length})
            </FilingLabel>
            <SubjectList subjects={bill.subjects} />
          </div>
        )}
        {bill.companions && (
          <p className="text-sm">
            <FilingLabel as="span">
              <Term id="term.companion">Companion bills</Term>
            </FilingLabel>{" "}
            <span className="meta">{bill.companions}</span>
          </p>
        )}
      </FolderSection>

      {/* 6: votes */}
      {hasVotes && (
        <FolderSection id="votes" title="Votes" label="02">
          {committees.length > 0 && (
            <div className="space-y-1">
              <FilingLabel>Committees</FilingLabel>
              <CommitteeVotes committees={committees} />
            </div>
          )}
          {floorVotes.length > 0 && (
            <RecordVoteList votes={floorVotes} billType={bill.bill_type} sessionLabel={bill.session_name} />
          )}
          {floorVotes.length > 0 && (
            <p className="text-sm text-ink-muted">
              {hasMemberVotes
                ? "Counts and member votes are from the official House Journal, with names as the journal prints them. Party and district are from Open States. "
                : "Individual member votes for this bill are not shown here; the House and Senate Journals are the official record. "}
              Senate member votes are not included.{" "}
              <Link href={`${TRANSPARENCY.path}#votes`} className="link">
                About voting records
              </Link>
            </p>
          )}
          <HelpNote id="viz.status">
            <p className="mt-1">
              Current status: <strong>{STANDING_LABELS[guidance.standing]}</strong>.
            </p>
          </HelpNote>
          <HelpNote id="viz.unavailable" />
        </FolderSection>
      )}

      {/* 7: history */}
      <FolderSection id="history" title="Legislative history" label="03">
        <p className="meta text-ink-muted">{actions.length} official actions, newest first</p>
        <HelpNote id="guide.history" />
        <ActivityTimeline actions={newestFirst.slice(0, VISIBLE_ACTIONS)} />
        {actions.length > VISIBLE_ACTIONS && (
          <details>
            <summary className="min-h-11 py-2 font-semibold">Show {actions.length - VISIBLE_ACTIONS} earlier actions</summary>
            <ActivityTimeline actions={newestFirst.slice(VISIBLE_ACTIONS)} start={VISIBLE_ACTIONS} />
          </details>
        )}
      </FolderSection>

      {/* 8: documents */}
      <FolderSection id="text" title="Documents" label="04">
        {versions.length === 0 ? (
          <p>No text has been published for this measure yet.</p>
        ) : (
          <div className="space-y-4">
            <HelpPanel title="How to read a bill">
              <p>
                A bill opens with its caption and the enacting clause (&ldquo;BE IT ENACTED BY THE LEGISLATURE OF THE STATE
                OF TEXAS&rdquo;), then numbered SECTIONs. Each section usually amends, adds to or repeals a specific part of
                Texas law.
              </p>
              <p>
                Choose a version below. The last one listed is the most recent. <Term id="reading.versions">Versions</Term>{" "}
                record the bill as it moved:{" "}
                <Term id="term.introduced">Introduced</Term>, committee reports, <Term id="term.engrossed">Engrossed</Term>{" "}
                and <Term id="term.enrolled">Enrolled</Term>.
              </p>
            </HelpPanel>
            <VersionNav versions={versions} selected={selected?.version_code ?? null} />
            {selected && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
                  <p>
                    Showing the <strong>{selected.description}</strong> version.
                  </p>
                  {selected.html_url && (
                    <a href={selected.html_url} className="link inline-flex min-h-11 items-center">
                      Official HTML
                    </a>
                  )}
                  {selected.pdf_url && (
                    <a href={selected.pdf_url} className="link inline-flex min-h-11 items-center">
                      Official PDF
                    </a>
                  )}
                  {selected.retrieved_at && text && (
                    <span className="meta text-ink-muted">
                      {selected.text_source === "pdf" ? "Text read from the official PDF" : "Retrieved"} {formatDateTime(selected.retrieved_at)}
                    </span>
                  )}
                </div>
                <HelpNote id={versionHelpId(selected.description)} />
                {selected.snapshot_count > 1 && (
                  <SystemNotice title="The official text of this version has changed since we first stored it">
                    <p>We keep every copy ({selected.snapshot_count} so far). The text below is the latest.</p>
                  </SystemNotice>
                )}
                {text ? (
                  <>
                    {selected.text_source === "pdf" && (
                      <div className="space-y-2">
                        <p className="border-l-4 border-accent bg-surface px-4 py-2.5 text-sm [overflow-wrap:anywhere]">
                          <span className="filing-label mr-2 text-accent-deep">Read from the PDF</span>
                          The Legislature has published this version only as a PDF, so this text was read from it.
                          Line breaks follow the printed page. Additions and removals are marked as the PDF shows them;
                          check the{" "}
                          {selected.pdf_url ? (
                            <a href={selected.pdf_url} className="link">
                              official PDF
                            </a>
                          ) : (
                            "official PDF"
                          )}{" "}
                          before relying on exact wording.
                        </p>
                        <HelpNote id="document.pdf-text" />
                      </div>
                    )}
                    <BillTextLegend />
                    <BillText text={text} officialUrl={selected.html_url} />
                  </>
                ) : selected.pdf_url ? (
                  <div className="space-y-3">
                    <SystemNotice title={selected.placeholder ? "This version is published as a PDF" : "This version's text isn't shown here"}>
                      <p>
                        {selected.placeholder
                          ? "The Legislature hasn't published web text for this version, and its PDF couldn't be read reliably as text here. The official PDF below is the published version; nothing on this page replaces it."
                          : "The official PDF below is the published version."}
                      </p>
                    </SystemNotice>
                    <OfficialPdf url={selected.pdf_url} title={`${bill.identifier}, ${selected.description} version`} />
                    <HelpNote id="document.pdf-only" />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <SystemNotice title="This version's text isn't shown here">
                      <p>
                        No web text or PDF link is listed for this version. The{" "}
                        <a href={bill.official_url} className="link">
                          official bill page
                        </a>{" "}
                        may have it.
                      </p>
                    </SystemNotice>
                    <HelpNote id="system.missing-text" />
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="space-y-2 border-t border-rule pt-4">
          <FilingLabel>
            <Term id="term.fiscal-note">Fiscal notes</Term>
          </FilingLabel>
          {fiscalNotes.length === 0 ? (
            <p className="text-sm">
              The official record lists no fiscal note for this measure.
              {isBillLike ? " Fiscal notes are usually added when a committee considers a bill." : ""}
            </p>
          ) : (
            <ul className="divide-y divide-rule border-y border-rule">
              {fiscalNotes.map((f) => (
                <li key={f.version_code} className="flex flex-wrap items-center gap-x-4 py-1.5 text-sm">
                  <span className="font-semibold">{f.description}</span>
                  {!f.html_url && !f.pdf_url && (
                    <span className="text-ink-muted">Listed in the official record, with no document link published.</span>
                  )}
                  {f.html_url && (
                    <a href={f.html_url} className="link inline-flex min-h-11 min-w-11 items-center">
                      HTML
                    </a>
                  )}
                  {f.pdf_url && (
                    <a href={f.pdf_url} className="link inline-flex min-h-11 min-w-11 items-center">
                      PDF
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {summaries.length > 0 && (
          <div className="space-y-2 border-t border-rule pt-4">
            <FilingLabel>Plain-language summary</FilingLabel>
            {summaries.map((s) => (
              <div key={s.id} className="space-y-3">
                <SummaryView summary={s} />
                <ReportForm targetType="ai_summary" targetId={s.id} />
              </div>
            ))}
          </div>
        )}
      </FolderSection>

      {/* 9–10: sources and freshness */}
      <FolderSection id="sources" title="Sources and freshness" label="05" tone="plain">
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[12rem_1fr]">
          <dt className="filing-label pt-0.5 text-ink">Official page</dt>
          <dd>
            <SourceCitation label={`Texas Legislature Online: ${bill.identifier} (${bill.session_id})`} href={bill.official_url} />
          </dd>
          <dt className="filing-label pt-0.5 text-ink">Data source</dt>
          <dd>
            {bill.source_name}. <span className="meta break-all text-ink-muted">{bill.source_url}</span>
          </dd>
          <dt className="filing-label pt-0.5 text-ink">Source updated</dt>
          <dd className="meta">{formatDateTime(bill.source_updated_at)}</dd>
          <dt className="filing-label pt-0.5 text-ink">Last checked</dt>
          <dd className="meta">{formatDateTime(bill.last_synced_at)}</dd>
          {bill.source_license_notes && (
            <>
              <dt className="filing-label pt-0.5 text-ink">Source disclaimer</dt>
              <dd className="text-ink-muted">{bill.source_license_notes}</dd>
            </>
          )}
        </dl>
        <ReportForm targetType="bill_data" targetId={bill.id} />
      </FolderSection>
    </article>
  );
}
