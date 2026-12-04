import type { Metadata } from "next";
import Link from "next/link";
import { TRANSPARENCY } from "@/config/brand";
import { OfficialPdf } from "@/components/admin/official-pdf";
import { notFound } from "next/navigation";
import { ActivityTimeline } from "@/components/admin/activity-timeline";
import { DossierNav } from "@/components/admin/dossier-nav";
import { MetaList } from "@/components/admin/page-header";
import { OpenOnHash } from "@/components/admin/open-on-hash";
import { RecordPanel } from "@/components/admin/record-panel";
import { FolderSection } from "@/components/admin/folder-section";
import { LegislatorList } from "@/components/admin/legislator-list";
import { SourceCitation } from "@/components/admin/source-citation";
import { StatusStamp } from "@/components/admin/status-stamp";
import { SystemNotice } from "@/components/admin/system-notice";
import { VersionNav } from "@/components/admin/version-nav";
import {
  CommitteeVotes,
  RecordVoteList,
} from "@/components/admin/vote-records";
import { BillText, BillTextLegend } from "@/components/bill-text";
import { HelpNote, HelpPanel } from "@/components/help/help-note";
import { Term } from "@/components/help/term";
import { DataUnavailable, StaleNotice } from "@/components/notices";
import { BackToResults } from "@/components/search-context";
import {
  AffectedGroupsView,
  SummaryView,
  type SummaryContent,
} from "@/components/summary-view";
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
import { shortTitle, statuteReferences } from "@/lib/statutes";
import { BILL_STEPS, billStepIndex, statusExplanation } from "@/lib/status";
import { cn } from "@/lib/utils";
import { ReportForm } from "./report-form";

export const dynamic = "force-dynamic";

type Params = { session: string; billId: string };

const VISIBLE_ACTIONS = 10;
const ACTOR: Record<string, string> = {
  house: "House",
  senate: "Senate",
  executive: "Governor",
  other: "",
};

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

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const p = await params;
  const parsed = parseBillSlug(p.billId);
  return {
    title: parsed
      ? `${parsed.billType} ${parsed.number} (${p.session})`
      : "Bill",
  };
}

const SUBJECTS_SHOWN = 8;

function SubjectChip({ subject }: { subject: string }) {
  return (
    <li>
      <Link
        href={`/bills?topic=${encodeURIComponent(subject)}`}
        className="inline-flex min-h-11 items-center border border-rule px-2.5 text-sm no-underline hover:border-folder-edge hover:bg-folder"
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
          <summary className="min-h-11 py-2 text-sm font-medium">
            Show {rest.length} more subjects
          </summary>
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

  const {
    bill,
    sponsors,
    actions,
    committees,
    floorVotes,
    versions,
    fiscalNotes,
    summaries,
  } = data;
  const hasMemberVotes = floorVotes.some((v) => v.records.length > 0);
  const selected =
    versions.find((v) => v.version_code === sp.version?.toUpperCase()) ??
    versions[versions.length - 1] ??
    null;
  const text = selected?.document_id
    ? await getDocumentText(selected.document_id)
    : null;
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
  const stopped =
    bill.status === "vetoed" || bill.status === "not_passed_session_ended";

  const lastSignificant = lastAction;
  // Read only from the official text of the version shown; nothing is inferred.
  const statutes = statuteReferences(text);
  const citedAs = shortTitle(text);
  const filedAction = actions[0];
  const longCaption = (bill.caption ?? "").length > 140;
  const chamberName = bill.chamber === "house" ? "House" : "Senate";
  const recordVoteCount = floorVotes.length;
  const docsOpen = Boolean(sp.version);

  // The newest approved summary with affected groups answers "How could it affect you?".
  const impactSummary = summaries.find(
    (s) => ((s.content as SummaryContent).affected_groups ?? []).length > 0,
  );

  const sections = [
    { id: "meaning", label: "What it means" },
    { id: "status", label: "Status" },
    { id: "impact", label: "Who it affects" },
    { id: "record", label: "The record" },
  ];

  return (
    <article className="space-y-12 sm:space-y-16">
      <OpenOnHash />
      <BackToResults />

      <header className="space-y-6">
        <h1 className="type-display font-meta [word-spacing:-0.3em]">
          {bill.identifier}
          <span className="sr-only">, {bill.session_name}</span>
        </h1>
        <div className="max-w-[52rem] space-y-3">
          {citedAs && (
            <p className="type-section">
              {citedAs}
              <span className="sr-only">
                {" "}
                (short title stated in the bill text)
              </span>
            </p>
          )}
          <p
            className={cn(
              "text-pretty",
              citedAs
                ? "type-record font-normal"
                : longCaption
                  ? "type-record font-normal"
                  : "type-subsection font-normal",
            )}
          >
            {bill.caption}
          </p>
          <p className="text-sm text-ink-muted">
            {citedAs
              ? "Short title as the bill text states it; caption as "
              : "Official "}
            {citedAs ? (
              "the Legislature records it"
            ) : (
              <Term id="term.caption">caption</Term>
            )}
            {bill.caption_version ? `, ${bill.caption_version} version` : ""}.
            Source:{" "}
            <a href={bill.official_url} className="link">
              Texas Legislature Online
            </a>
            .
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-y border-ink py-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
          {[
            {
              label: "Session",
              value: bill.session_id,
              title: bill.session_name,
            },
            { label: "Chamber of origin", value: chamberName },
            ...(filedAction
              ? [{ label: "Filed", value: formatDate(filedAction.action_date) }]
              : []),
            ...(lastAction
              ? [
                  {
                    label: "Latest action",
                    value: formatDate(lastAction.action_date),
                  },
                ]
              : []),
            ...(selected
              ? [{ label: "Text version", value: selected.description }]
              : []),
            { label: "Checked", value: formatDate(bill.last_synced_at) },
          ].map((it) => (
            <div key={it.label} className="min-w-0">
              <dt className="text-ink-muted">{it.label}</dt>
              <dd
                className="font-meta [overflow-wrap:anywhere]"
                title={it.title}
              >
                {it.value}
              </dd>
            </div>
          ))}
          <div className="col-span-2 sm:col-span-3 lg:col-span-6">
            <dt className="sr-only">Status</dt>
            <dd>
              <StatusStamp status={bill.status} />
            </dd>
          </div>
        </dl>
        <StaleNotice lastSynced={bill.last_synced_at} />
      </header>

      <DossierNav items={sections} />

      <div className="grid gap-12 sm:gap-16 lg:grid-cols-12 lg:gap-x-12">
        {/* 1. What does it mean? */}
        <FolderSection
          id="meaning"
          title="What does it mean?"
          className="lg:col-span-8"
        >
          {summaries.length > 0 ? (
            summaries.map((s) => (
              <div key={s.id} className="space-y-3">
                <SummaryView summary={s} />
                <ReportForm targetType="ai_summary" targetId={s.id} />
              </div>
            ))
          ) : (
            <div className="measure space-y-3">
              <p>
                We haven&apos;t published a reviewed plain-language explanation
                of this {isBillLike ? "bill" : "measure"} yet. The caption above
                is the Legislature&apos;s own one-line description; it says what
                the {isBillLike ? "bill" : "measure"} is about, not what it
                changes.
              </p>
              <p>
                To see exactly what it would change, read the official text
                under{" "}
                <a href="#text" className="link">
                  Bill text and versions
                </a>
                : wording being added is underlined and wording being removed is
                struck through.
              </p>
            </div>
          )}
          {isJointResolution(bill.bill_type) && (
            <p className="measure">
              This is a <Term id="term.joint-resolution">joint resolution</Term>
              : a proposed amendment to the Texas Constitution. It never goes to
              the Governor and takes effect only if voters approve it.
            </p>
          )}
          {statutes.length > 0 && selected && (
            <div className="space-y-3 border-t border-rule pt-4">
              <h3 className="font-medium">Texas law this version changes</h3>
              <dl className="space-y-3">
                {statutes.map((c) => (
                  <div
                    key={c.code}
                    className="grid gap-x-6 gap-y-1 sm:grid-cols-[12rem_minmax(0,1fr)]"
                  >
                    <dt className="text-sm">{c.code}</dt>
                    <dd className="min-w-0 space-y-1 font-meta text-sm leading-relaxed [overflow-wrap:anywhere]">
                      {c.amended.length > 0 && (
                        <p>
                          <span className="font-sans text-ink-muted">
                            Amends{" "}
                          </span>
                          {c.amended
                            .map((u) =>
                              u.replace(
                                /(Section|Chapter|Subchapter|Article) /g,
                                "$1\u00a0",
                              ),
                            )
                            .join(" · ")}
                        </p>
                      )}
                      {c.repealed.length > 0 && (
                        <p>
                          <span className="font-sans text-ink-muted">
                            Repeals{" "}
                          </span>
                          {c.repealed
                            .map((u) =>
                              u.replace(
                                /(Section|Chapter|Subchapter|Article) /g,
                                "$1\u00a0",
                              ),
                            )
                            .join(" · ")}
                        </p>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="text-xs text-ink-muted">
                Read from the &ldquo;is amended&rdquo; and &ldquo;is
                repealed&rdquo; clauses of the {selected.description} text.
                Sections the bill adds inside these are not listed separately;
                the{" "}
                <a href="#text" className="link">
                  bill text
                </a>{" "}
                has every change.
              </p>
              <HelpNote id="term.statute-reference" />
            </div>
          )}
          {bill.subjects.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm text-ink-muted">
                <Term id="term.subjects">Subjects</Term> assigned by the
                Legislature ({bill.subjects.length})
              </p>
              <SubjectList subjects={bill.subjects} />
            </div>
          )}
          <HelpPanel title="How to read a bill">
            <p>
              A bill opens with its caption and the enacting clause (&ldquo;BE
              IT ENACTED BY THE LEGISLATURE OF THE STATE OF TEXAS&rdquo;), then
              numbered SECTIONs. Each section usually amends, adds to or repeals
              a specific part of Texas law.
            </p>
          </HelpPanel>
        </FolderSection>

        {/* 2. What's the status? */}
        <FolderSection
          id="status"
          title="What’s the status?"
          className="lg:col-span-8 lg:col-start-1"
        >
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-10">
            <div className="space-y-4">
              <p className="type-record">
                {STANDING_LABELS[guidance.standing]}
              </p>
              <p className="measure">
                {statusExplanation(bill.status, bill.bill_type)}
              </p>

              {isBillLike && step > 0 && (
                <div className="space-y-1.5">
                  <ol
                    aria-label="Legislative progress"
                    className="grid grid-cols-4 border-t-2 border-ink"
                  >
                    {BILL_STEPS.map((s, i) => {
                      const pos = i + 1;
                      const reached = pos <= step;
                      const current = pos === step;
                      return (
                        <li
                          key={s.key}
                          className={cn(
                            "min-w-0 border-r border-rule px-1.5 pt-2 pb-1 text-[0.8125rem] leading-tight [overflow-wrap:anywhere] [hyphens:auto] last:border-r-0 sm:text-sm",
                            reached
                              ? current
                                ? stopped
                                  ? "bg-surface-sunken font-medium"
                                  : "bg-folder font-medium"
                                : ""
                              : "text-ink-muted",
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className="block font-meta text-xs"
                          >
                            {reached ? "■" : "□"}
                          </span>
                          {s.label}
                          <span className="sr-only">
                            {current
                              ? " (current stage)"
                              : reached
                                ? " (reached)"
                                : " (not reached)"}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                  <p className="text-xs text-ink-muted">
                    Bills can stall, be sent back or die at any stage; most
                    never reach the end.
                  </p>
                </div>
              )}

              <MetaList
                className="border-t border-rule pt-3"
                items={[
                  ...(lastSignificant
                    ? [
                        {
                          label: "Latest official action",
                          value: (
                            <>
                              <span className="meta">
                                {formatDate(lastSignificant.action_date)}
                              </span>
                              {ACTOR[lastSignificant.actor]
                                ? ` · ${ACTOR[lastSignificant.actor]}`
                                : ""}{" "}
                              · {lastSignificant.description}
                              {lastSignificant.comment && (
                                <span className="text-ink-muted">
                                  {" "}
                                  ({lastSignificant.comment})
                                </span>
                              )}
                            </>
                          ),
                        },
                      ]
                    : []),
                  ...(bill.status_date
                    ? [
                        {
                          label: "Status as of",
                          value: (
                            <span className="meta">
                              {formatDate(bill.status_date)}
                            </span>
                          ),
                        },
                      ]
                    : []),
                  ...(!isBillLike
                    ? []
                    : [
                        {
                          label: "In effect?",
                          value:
                            guidance.standing === "enacted" && effectiveText ? (
                              <span>
                                <Term id="term.effective-date">
                                  Effective date
                                </Term>
                                : {effectiveText}
                              </span>
                            ) : guidance.standing === "enacted" ? (
                              "Enacted. The official history doesn't state an effective date we can show; check the official page."
                            ) : isJointResolution(bill.bill_type) ? (
                              "No. A proposed constitutional amendment takes effect only if the Legislature passes it and voters approve it."
                            ) : (
                              "No. A bill becomes law only if both chambers pass it and the Governor signs it or lets it become law."
                            ),
                        },
                      ]),
                ]}
              />
            </div>
            <HelpNote id="guide.status" className="self-start">
              <p>
                <span className="font-medium">Where this stands:</span>{" "}
                {guidance.stage}. {guidance.stageExplanation}
              </p>
              {guidance.missing.length > 0 && (
                <>
                  <p className="font-medium">Not in this record:</p>
                  <ul className="ml-4 list-disc">
                    {guidance.missing.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                </>
              )}
            </HelpNote>
          </div>
        </FolderSection>

        {/* 3. How does it affect you? */}
        <FolderSection
          id="impact"
          title="How could it affect you?"
          className="lg:col-span-8 lg:col-start-1"
        >
          {impactSummary ? (
            <div className="space-y-3">
              <AffectedGroupsView summary={impactSummary} />
              <p className="measure text-sm text-ink-muted">
                {guidance.standing === "enacted"
                  ? "It has been enacted: if it applies to you, the effective date is when it starts to."
                  : "It is a proposal: it changes nothing unless it becomes law, and its text may change before then."}
              </p>
            </div>
          ) : (
            <div className="measure space-y-3">
              <p>
                We don&apos;t yet have a reviewed explanation of who this{" "}
                {isBillLike ? "bill" : "measure"} could affect, so we won&apos;t
                guess.
                {guidance.standing === "enacted"
                  ? " It has been enacted: if it applies to you, the effective date above is when it starts to."
                  : isBillLike
                    ? " It is a proposal: it changes nothing unless it becomes law."
                    : " Resolutions like this one don’t amend state statutes."}
              </p>
              <p className="text-sm text-ink-muted">
                The subjects above show which areas of law it touches. Whether
                it applies to you depends on its exact text and your
                circumstances. Nothing here is legal advice.
              </p>
            </div>
          )}
        </FolderSection>
      </div>

      {/* Explore the record: supporting evidence, each part independently expandable. */}
      <section
        id="record"
        aria-labelledby="record-heading"
        className="space-y-2"
      >
        <div className="border-t-2 border-ink pt-3">
          <h2 id="record-heading" className="type-section">
            Explore the record
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            History, legislators, votes, documents and sources behind the
            answers above.
          </p>
        </div>

        <RecordPanel
          id="history"
          title="Legislative history"
          note={`${actions.length} official actions`}
        >
          <p className="meta text-ink-muted">Newest first</p>
          <HelpNote id="guide.history" />
          <ActivityTimeline actions={newestFirst.slice(0, VISIBLE_ACTIONS)} />
          {actions.length > VISIBLE_ACTIONS && (
            <details>
              <summary className="min-h-11 py-2 font-medium">
                Show {actions.length - VISIBLE_ACTIONS} earlier actions
              </summary>
              <ActivityTimeline
                actions={newestFirst.slice(VISIBLE_ACTIONS)}
                start={VISIBLE_ACTIONS}
              />
            </details>
          )}
        </RecordPanel>

        <RecordPanel
          id="people"
          title="Authors and sponsors"
          note={`${sponsors.length} listed`}
        >
          <LegislatorList sponsors={sponsors} />
          {hasMemberDetails && (
            <p className="text-sm text-ink-muted">
              Party and district for the {bill.session_name.split(",")[0]} are
              from Open States and are not part of the official bill record.
            </p>
          )}
          <HelpNote id="system.party-district" />
          {bill.companions && (
            <p className="text-sm">
              <Term id="term.companion">Companion bills</Term>:{" "}
              <span className="meta">{bill.companions}</span>
            </p>
          )}
        </RecordPanel>

        {hasVotes && (
          <RecordPanel
            id="votes"
            title="Committees and votes"
            note={
              recordVoteCount > 0
                ? `${recordVoteCount} record vote${recordVoteCount === 1 ? "" : "s"}`
                : `${committees.length} committee${committees.length === 1 ? "" : "s"}`
            }
          >
            {committees.length > 0 && (
              <div className="space-y-1">
                <p className="text-sm text-ink-muted">Committees</p>
                <CommitteeVotes committees={committees} />
              </div>
            )}
            {floorVotes.length > 0 && (
              <RecordVoteList
                votes={floorVotes}
                billType={bill.bill_type}
                sessionLabel={bill.session_name}
              />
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
                Current status:{" "}
                <span className="font-medium">
                  {STANDING_LABELS[guidance.standing]}
                </span>
                .
              </p>
            </HelpNote>
            <HelpNote id="viz.unavailable" />
          </RecordPanel>
        )}

        <RecordPanel
          id="text"
          title="Bill text and versions"
          note={`${versions.length} version${versions.length === 1 ? "" : "s"}`}
          open={docsOpen}
        >
          {versions.length === 0 ? (
            <p>No text has been published for this measure yet.</p>
          ) : (
            <div className="space-y-4">
              <HelpPanel title="Versions">
                <p>
                  Choose a version below. The last one listed is the most
                  recent. <Term id="reading.versions">Versions</Term> record the
                  bill as it moved: <Term id="term.introduced">Introduced</Term>
                  , committee reports,{" "}
                  <Term id="term.engrossed">Engrossed</Term> and{" "}
                  <Term id="term.enrolled">Enrolled</Term>.
                </p>
              </HelpPanel>
              <VersionNav
                versions={versions}
                selected={selected?.version_code ?? null}
              />
              {selected && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
                    <p>
                      Showing the{" "}
                      <span className="font-medium">
                        {selected.description}
                      </span>{" "}
                      version.
                    </p>
                    {selected.html_url && (
                      <a
                        href={selected.html_url}
                        className="link inline-flex min-h-11 items-center"
                      >
                        Official HTML
                      </a>
                    )}
                    {selected.pdf_url && (
                      <a
                        href={selected.pdf_url}
                        className="link inline-flex min-h-11 items-center"
                      >
                        Official PDF
                      </a>
                    )}
                    {selected.retrieved_at && text && (
                      <span className="meta text-ink-muted">
                        {selected.text_source === "pdf"
                          ? "Text read from the official PDF"
                          : "Retrieved"}{" "}
                        {formatDateTime(selected.retrieved_at)}
                      </span>
                    )}
                  </div>
                  <HelpNote id={versionHelpId(selected.description)} />
                  {selected.snapshot_count > 1 && (
                    <SystemNotice title="The official text of this version has changed since we first stored it">
                      <p>
                        We keep every copy ({selected.snapshot_count} so far).
                        The text below is the latest.
                      </p>
                    </SystemNotice>
                  )}
                  {text ? (
                    <>
                      {selected.text_source === "pdf" && (
                        <div className="space-y-2">
                          <SystemNotice title="Read from the PDF">
                            <p>
                              The Legislature has published this version only as
                              a PDF, so this text was read from it. Line breaks
                              follow the printed page. Additions and removals
                              are marked as the PDF shows them; check the{" "}
                              {selected.pdf_url ? (
                                <a href={selected.pdf_url} className="link">
                                  official PDF
                                </a>
                              ) : (
                                "official PDF"
                              )}{" "}
                              before relying on exact wording.
                            </p>
                          </SystemNotice>
                          <HelpNote id="document.pdf-text" />
                        </div>
                      )}
                      <BillTextLegend />
                      <BillText text={text} officialUrl={selected.html_url} />
                    </>
                  ) : selected.pdf_url ? (
                    <div className="space-y-3">
                      <SystemNotice
                        title={
                          selected.placeholder
                            ? "This version is published as a PDF"
                            : "This version's text isn't shown here"
                        }
                      >
                        <p>
                          {selected.placeholder
                            ? "The Legislature hasn't published web text for this version, and its PDF couldn't be read reliably as text here. The official PDF below is the published version; nothing on this page replaces it."
                            : "The official PDF below is the published version."}
                        </p>
                      </SystemNotice>
                      <OfficialPdf
                        url={selected.pdf_url}
                        title={`${bill.identifier}, ${selected.description} version`}
                      />
                      <HelpNote id="document.pdf-only" />
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <SystemNotice title="This version's text isn't shown here">
                        <p>
                          No web text or PDF link is listed for this version.
                          The{" "}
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
        </RecordPanel>

        <RecordPanel
          id="fiscal"
          title="Fiscal notes"
          note={
            fiscalNotes.length === 0
              ? "None listed"
              : `${fiscalNotes.length} listed`
          }
        >
          <HelpNote id="term.fiscal-note" />
          {fiscalNotes.length === 0 ? (
            <p className="text-sm">
              The official record lists no fiscal note for this measure.
              {isBillLike
                ? " Fiscal notes are usually added when a committee considers a bill."
                : ""}
            </p>
          ) : (
            <ul className="divide-y divide-rule border-y border-rule">
              {fiscalNotes.map((f) => (
                <li
                  key={f.version_code}
                  className="flex flex-wrap items-center gap-x-4 py-1.5 text-sm"
                >
                  <span className="font-medium">{f.description}</span>
                  {!f.html_url && !f.pdf_url && (
                    <span className="text-ink-muted">
                      Listed in the official record, with no document link
                      published.
                    </span>
                  )}
                  {f.html_url && (
                    <a
                      href={f.html_url}
                      className="link inline-flex min-h-11 min-w-11 items-center"
                    >
                      HTML
                    </a>
                  )}
                  {f.pdf_url && (
                    <a
                      href={f.pdf_url}
                      className="link inline-flex min-h-11 min-w-11 items-center"
                    >
                      PDF
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </RecordPanel>

        <RecordPanel
          id="sources"
          title="Sources and provenance"
          note={
            <span className="meta">
              Checked {formatDate(bill.last_synced_at)}
            </span>
          }
        >
          <MetaList
            items={[
              {
                label: "Official page",
                value: (
                  <SourceCitation
                    label={`Texas Legislature Online: ${bill.identifier} (${bill.session_id})`}
                    href={bill.official_url}
                  />
                ),
              },
              {
                label: "Data source",
                value: (
                  <>
                    {bill.source_name}.{" "}
                    <span className="meta break-all text-ink-muted">
                      {bill.source_url}
                    </span>
                  </>
                ),
              },
              {
                label: "Source updated",
                value: (
                  <span className="meta">
                    {formatDateTime(bill.source_updated_at)}
                  </span>
                ),
              },
              {
                label: "Last checked",
                value: (
                  <span className="meta">
                    {formatDateTime(bill.last_synced_at)}
                  </span>
                ),
              },
              ...(bill.source_license_notes
                ? [
                    {
                      label: "Source disclaimer",
                      value: (
                        <span className="text-ink-muted">
                          {bill.source_license_notes}
                        </span>
                      ),
                    },
                  ]
                : []),
            ]}
          />
          <ReportForm targetType="bill_data" targetId={bill.id} />
        </RecordPanel>
      </section>
    </article>
  );
}
