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
import { DocSection } from "@/components/bill/doc-section";
import { LegislatorList } from "@/components/admin/legislator-list";
import { ParticipationList } from "@/components/admin/participation-list";
import { SourceCitation } from "@/components/admin/source-citation";
import { StageTimeline } from "@/components/admin/stage-timeline";
import { StatuteUnits } from "@/components/admin/statute-units";
import { SystemNotice } from "@/components/admin/system-notice";
import { VersionNav } from "@/components/admin/version-nav";
import {
  CommitteeVotes,
  RecordVoteList,
} from "@/components/admin/vote-records";
import { BillText, BillTextLegend } from "@/components/bill-text";
import { BillRelevance, PersonalRelevance } from "@/components/briefing/bill-relevance";
import { HelpNote, HelpPanel } from "@/components/help/help-note";
import { More } from "@/components/more";
import { Term } from "@/components/help/term";
import { DataUnavailable, StaleNotice } from "@/components/notices";
import { BackToResults } from "@/components/search-context";
import {
  AffectedGroupsView,
  PopulationImpactsView,
  SubjectGroupsView,
  SummaryView,
  type SummaryContent,
} from "@/components/summary-view";
import { getBill, getDocumentText, type BillPage } from "@/lib/bills";
import { DataUnavailableError } from "@/lib/db";
import type { SummaryImpactContent } from "@/lib/impact/eligibility";
import { formatDate, formatDateTime, formatTimestampDate } from "@/lib/format";
import { recordFreshness } from "@/lib/freshness";
import { versionHelpId } from "@/lib/help/registry";
import {
  STANDING_LABELS,
  effectiveDateExplanation,
  effectiveDateInfo,
  isJointResolution,
  statusGuidance,
} from "@/lib/help/status-guidance";
import { participationGuidance, texasToday } from "@/lib/participation";
import { parseBillSlug } from "@/lib/search-params";
import { shortTitle, statuteReferences } from "@/lib/statutes";
import { PROPOSED_EXPLANATION, billStepIndex, statusExplanation } from "@/lib/status";
import { keepLastWordsTogether } from "@/lib/typography";
import { billKey, headlineKeywords, markKeywords } from "@/lib/headline-keywords";
import { headlineOf } from "@/lib/impact/edition";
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
        className="catalog-label relative no-underline after:absolute after:inset-x-0 after:-inset-y-2.5 after:content-[''] hover:bg-folder"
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
      <ul className="measure flex flex-wrap gap-x-1.5 gap-y-2.5">
        {head.map((s) => (
          <SubjectChip key={s} subject={s} />
        ))}
      </ul>
      {rest.length > 0 && (
        <details>
          <summary className="min-h-11 py-2 text-body font-medium">
            Show {rest.length} more subjects
          </summary>
          <ul className="measure flex flex-wrap gap-x-1.5 gap-y-2.5">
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
  const freshness = recordFreshness({
    billSyncedAt: bill.last_synced_at,
    sessionCheckedAt: bill.session_checked_at,
    sessionEndDate: bill.session_end_date,
  });
  const checkedAt = freshness.checkedAt ?? bill.last_synced_at;
  const guidance = statusGuidance({
    status: bill.status,
    billType: bill.bill_type,
    hasText: Boolean(text),
    hasFiscalNote: fiscalNotes.length > 0,
    hasRecordVotes: floorVotes.length > 0 && !hasMemberVotes,
    stale: freshness.stale,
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
  const chamberName = bill.chamber === "house" ? "House" : "Senate";
  const recordVoteCount = floorVotes.length;
  const docsOpen = Boolean(sp.version);

  // The newest approved summary with affected groups answers "How could it affect you?".
  const impactSummary = summaries.find(
    (s) => ((s.content as SummaryContent).affected_groups ?? []).length > 0,
  );

  const participation = participationGuidance({
    status: bill.status,
    billType: bill.bill_type,
    chamber: bill.chamber,
    sessionName: bill.session_name,
    sessionStart: bill.session_start_date,
    sessionEnd: bill.session_end_date,
    today: texasToday(),
    actions,
    committees,
    sponsors,
    officialUrl: bill.official_url,
  });

  const sections = [
    { id: "meaning", label: "What it would do" },
    { id: "impact", label: "Who it’s relevant to" },
    { id: "status", label: "Where it stands" },
    { id: "involved", label: "What you can do" },
    { id: "record", label: "Official record" },
  ];

  const measure = `${chamberName} ${isJointResolution(bill.bill_type) ? "joint resolution" : isBillLike ? "bill" : "resolution"}`;
  // The newest summary leads the page: its overview, split into a plain-language headline and a deck.
  const lead = summaries[0]
    ? headlineOf((summaries[0].content as SummaryContent).overview.text, bill.bill_type, bill.status)
    : null;
  const effectiveLine = (summaries[0]?.content as SummaryContent | undefined)?.effective_dates?.[0]?.text ?? null;

  return (
    <article className="doc-flow">
      <OpenOnHash />

      <nav aria-label="Breadcrumb" className="text-body">
        <BackToResults />
      </nav>

      {/* The page leads with what could change, in plain language, then one line of status and the
          Legislature's own identifier and caption. Without a summary, the identifier and caption lead. */}
      {/* The headline runs across the whole grid, so a long one sets in two to four lines; the deck under it keeps
          the reading width, beside the facts of the record. */}
      <header className="doc-section bill-header !mt-4">
        <div className="bill-header__title space-y-5">
          <p className="text-body text-ink-muted">
            <span className="font-medium text-ink">{bill.identifier}</span>
            <span className="caption-aside"> · {measure}</span> · {bill.session_name}
          </p>
          {lead ? (
            <h1 className="type-display bill-header__headline">
              {/* Up to two reviewed keywords in cobalt, the bill's subject (lib/headline-keywords.ts). Colour only. */}
              {markKeywords(keepLastWordsTogether(lead.headline), headlineKeywords(billKey(bill), lead.headline)).map(
                (part, i) =>
                  part.keyword ? (
                    <span key={i} className="bill-header__keyword">
                      {part.text}
                    </span>
                  ) : (
                    part.text
                  ),
              )}
              <span className="sr-only">
                {" "}
                ({bill.identifier}, {bill.session_name})
              </span>
            </h1>
          ) : (
            <h1 className="type-title whitespace-nowrap tabular-nums">
              {bill.identifier}
              <span className="sr-only">, {bill.session_name}</span>
            </h1>
          )}
        </div>
        <div className="doc-section__head space-y-5">
          {lead ? (
            lead.deck && <p className="type-lede measure">{keepLastWordsTogether(lead.deck)}</p>
          ) : (
            <p className="type-caption measure">{keepLastWordsTogether(citedAs ?? bill.caption ?? "")}</p>
          )}
          {lead && (
            <PersonalRelevance
              content={(summaries[0]?.content as SummaryImpactContent | undefined) ?? null}
              summaryCurrent={summaries[0]?.version_code === versions[versions.length - 1]?.version_code}
              status={bill.status}
            />
          )}
        </div>
        {/* Desktop: the facts of the record in a column beside the headline. Phones: straight after it, as before. */}
        <div className="bill-facts space-y-5">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium">{STANDING_LABELS[guidance.standing]}</span>
            {lastSignificant && (
              <span className="text-ink-muted">
                {/^filed$/i.test(lastSignificant.description.trim())
                  ? `Filed ${formatDate(lastSignificant.action_date)}`
                  : `${lastSignificant.description}, ${formatDate(lastSignificant.action_date)}`}
              </span>
            )}
          </p>
          {lead && effectiveLine && guidance.standing !== "enacted" && guidance.standing !== "not_enacted" && (
            <p className="measure text-ink-muted">
              {keepLastWordsTogether(effectiveLine)}
              {guidance.standing === "proposed" || guidance.standing === "passed_legislature" ? " Only if it becomes law." : ""}
            </p>
          )}
          {/* The Legislature's own caption is one step away; the official page stays in view beside it. */}
          {(lead || citedAs) && (
            <div className="bill-source flex flex-wrap items-start gap-x-6">
              <More label="Official caption" less="Hide the official caption" className="measure text-ink-muted">
                {citedAs ? (
                  <p>
                    Short title: <span className="type-official text-body text-ink">{citedAs}</span>
                  </p>
                ) : null}
                <p>
                  Official <Term id="term.caption">caption</Term>
                  {bill.caption_version ? ` (${bill.caption_version} version)` : ""}:{" "}
                  <span className="type-official text-body text-ink">{keepLastWordsTogether(bill.caption ?? "")}</span>
                </p>
              </More>
              <a href={bill.official_url} className="link inline-flex min-h-11 items-center whitespace-nowrap text-ink">
                Texas Legislature Online
              </a>
            </div>
          )}
          {!lead && !citedAs && (
            <p className="text-body text-ink-muted">
              Official caption from{" "}
              <a href={bill.official_url} className="link text-ink">
                Texas Legislature Online
              </a>
              {filedAction ? `. Filed ${formatDate(filedAction.action_date)}.` : "."}
            </p>
          )}
        </div>
        <div className="help-only doc-section__margin">
          <HelpNote id="term.caption" />
          {checkedAt && (
            <p className="text-body">
              Last checked against the official record on {formatDateTime(checkedAt)}.
            </p>
          )}
        </div>
      </header>

      {freshness.stale && (
        <div className="doc-section !mt-6">
          <div className="doc-section__head">
            <StaleNotice freshness={freshness} />
          </div>
        </div>
      )}

      <DossierNav items={sections} className="!mt-6" />

        {/* 1. What it would do */}
        <DocSection
          id="meaning"
          part="A"
          title="What it would do"
          margin={
            <>
              <HelpPanel title="How to read a bill">
                <p>
                  A bill opens with its caption and the enacting clause (&ldquo;BE IT ENACTED BY THE LEGISLATURE OF
                  THE STATE OF TEXAS&rdquo;), then numbered SECTIONs. Each section usually amends, adds to or
                  repeals a specific part of Texas law.
                </p>
              </HelpPanel>
            </>
          }
        >
          {summaries.length > 0 ? (
            summaries.map((s, i) => (
              <div key={s.id} className="space-y-4">
                <SummaryView summary={s} staleSince={freshness.stale ? checkedAt : null} showOverview={i > 0} />
                <ReportForm targetType="ai_summary" targetId={s.id} />
              </div>
            ))
          ) : (
            <p className="measure">
              We haven&apos;t written a plain-language summary of this {isBillLike ? "bill" : "measure"} yet. The
              caption above says what it is about, not what it would change; the{" "}
              <a href="#text" className="link">
                bill text
              </a>{" "}
              has every change.
            </p>
          )}
          {isJointResolution(bill.bill_type) && (
            <p className="measure">
              This is a <Term id="term.joint-resolution">joint resolution</Term>: a proposed amendment to the Texas
              Constitution. It never goes to the Governor and takes effect only if voters approve it.
            </p>
          )}
        </DocSection>

        {/* 3. Who it's relevant to */}
        <DocSection id="impact" part="B" title="Who it’s relevant to">
          {/* Personal and professional relevance, under the same eligibility rule as the briefings. */}
          {impactSummary ? (
            <>
              <AffectedGroupsView summary={impactSummary} />
              <PopulationImpactsView summary={impactSummary} />
              <p className="measure text-body text-ink-muted">
                {guidance.standing === "enacted"
                  ? "Whether it applies depends on your situation. This isn’t legal advice."
                  : "A proposal changes nothing unless it becomes law. This isn’t legal advice."}
              </p>
            </>
          ) : (
            <div className="measure space-y-3">
              <p>
                We haven&apos;t analyzed who this {isBillLike ? "bill" : "measure"} is relevant to yet, so we won&apos;t
                guess.
                {guidance.standing === "enacted"
                  ? " It became law. If it applies to you, it starts on its effective date."
                  : isBillLike
                    ? " It is a proposal, so it changes nothing unless it becomes law."
                    : " Resolutions like this one don’t change state law."}
              </p>
              <SubjectGroupsView subjects={bill.subjects ?? []} />
            </div>
          )}
          <BillRelevance
            content={(summaries[0]?.content as SummaryImpactContent | undefined) ?? null}
            summaryCurrent={Boolean(summaries[0]) && summaries[0].version_code === versions[versions.length - 1]?.version_code}
            status={bill.status}
            personal={false}
          />
        </DocSection>

        {/* 2. What's the status? */}
        <DocSection
          id="status"
          part="C"
          title="Where it stands"
          margin={
            <HelpNote id="guide.status">
              <p>
                <span className="font-medium">Where this stands:</span> {guidance.stage}. {guidance.stageExplanation}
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
          }
        >
          <div className="measure space-y-4">
            <p className="type-section">
              {STANDING_LABELS[guidance.standing]}
              {bill.status_date && (
                <span className="caption-aside font-normal text-ink-muted"> · as of {formatDate(bill.status_date)}</span>
              )}
            </p>
            {/* "Proposed, not law" is the heading already; other standings explain themselves here. */}
            {statusExplanation(bill.status, bill.bill_type) !== PROPOSED_EXPLANATION && (
              <p>{statusExplanation(bill.status, bill.bill_type)}</p>
            )}
            {isBillLike && (
              <p>
                {guidance.standing === "enacted" && effectiveText ? (
                  <>
                    <Term id="term.effective-date">When it takes effect</Term>: {effectiveText}
                  </>
                ) : guidance.standing === "enacted" ? (
                  "The official history doesn’t give an effective date we can show. Check the official page."
                ) : isJointResolution(bill.bill_type) ? (
                  "A proposed constitutional amendment takes effect only if the Legislature passes it and voters approve it."
                ) : guidance.standing === "not_enacted" ? null : (
                  "A bill becomes law only if both chambers pass it and the Governor signs it or lets it become law."
                )}
              </p>
            )}
            {isBillLike && step > 0 && (
              <StageTimeline step={step} stopped={stopped} enacted={guidance.standing === "enacted"} />
            )}
            {lastSignificant && (
              <p className="text-body text-ink-muted">
                Latest official action: {lastSignificant.description}
                {lastSignificant.comment && <> ({lastSignificant.comment})</>}, {formatDate(lastSignificant.action_date)}
                {ACTOR[lastSignificant.actor] ? `, ${ACTOR[lastSignificant.actor]}` : ""}.{" "}
                <a href="#history" className="link">
                  Full history
                </a>
              </p>
            )}
          </div>
        </DocSection>

        {/* 4. How can you get involved? */}
        <DocSection id="involved" part="D" title="What you can do" margin={<HelpNote id="guide.involved" />}>
          <ParticipationList guidance={participation} />
        </DocSection>

      {/* Explore the record: supporting evidence, each part independently expandable. */}
      {/* The secondary disclosure area: the same ruled index on every bill. Rules belong
          here, where they separate dense records; each part opens on its own. */}
      {/* Part E, the supporting record: deliberately quieter than the four questions.
          A part rule and label head it; each part below opens on its own. */}
      <section id="record" aria-labelledby="record-heading" className="doc-section doc-section--record">
        <div className="doc-section__head">
          <h2 id="record-heading" className="section-head type-section">
            Official record
          </h2>
        </div>
        <div className="doc-section__body doc-index min-w-0">

        <RecordPanel
          id="history"
          title="History"
          note={`${actions.length} official actions`}
        >
          <p className="text-body text-ink-muted">Newest first</p>
          <HelpNote id="guide.history" />
          <ActivityTimeline actions={newestFirst.slice(0, VISIBLE_ACTIONS)} total={actions.length} />
          {actions.length > VISIBLE_ACTIONS && (
            <details>
              <summary className="min-h-11 py-2 font-medium">
                Show {actions.length - VISIBLE_ACTIONS} earlier actions
              </summary>
              <ActivityTimeline
                actions={newestFirst.slice(VISIBLE_ACTIONS)}
                start={VISIBLE_ACTIONS}
                total={actions.length}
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
            <p className="text-body text-ink-muted">
              Party and district for the {bill.session_name.split(",")[0]} are
              from Open States and are not part of the official bill record.
            </p>
          )}
          <HelpNote id="system.party-district" />
          {bill.companions && (
            <p className="text-body">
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
                <p className="text-body text-ink-muted">Committees</p>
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
              <p className="text-body text-ink-muted">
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
                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-body">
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

        {statutes.length > 0 && selected && (
          <RecordPanel id="laws" title="Texas laws it changes" note={`${statutes.length} ${statutes.length === 1 ? "code" : "codes"}`}>
            <dl className="space-y-3">
              {statutes.map((c) => (
                <div key={c.code} className="grid gap-x-6 gap-y-1 sm:grid-cols-[12rem_minmax(0,1fr)]">
                  <dt className="font-medium">{c.code}</dt>
                  <dd className="min-w-0 space-y-1 tabular-nums text-body [overflow-wrap:anywhere]">
                    <StatuteUnits verb="Amends" units={c.amended} />
                    <StatuteUnits verb="Repeals" units={c.repealed} />
                  </dd>
                </div>
              ))}
            </dl>
            <p className="measure text-body text-ink-muted">
              Taken from the {selected.description} text. Sections it adds inside these codes aren&apos;t listed
              separately; the{" "}
              <a href="#text" className="link">
                bill text
              </a>{" "}
              has every change.
            </p>
            <HelpNote id="term.statute-reference" />
          </RecordPanel>
        )}

        {bill.subjects.length > 0 && (
          <RecordPanel id="subjects" title="Subjects" note={`${bill.subjects.length} listed`}>
            <p className="text-body text-ink-muted">
              <Term id="term.subjects">Topics the Legislature filed it under</Term>. Each one lists other bills on
              the same topic.
            </p>
            <SubjectList subjects={bill.subjects} />
          </RecordPanel>
        )}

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
            <p className="text-body">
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
                  className="flex flex-wrap items-center gap-x-4 py-1.5 text-body"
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
          title="Sources"
          note={
            <span className="meta">
              Checked {formatTimestampDate(checkedAt)}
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
                    {formatDateTime(checkedAt)}
                    {freshness.final && (
                      <span className="text-ink-muted">
                        {" "}
                        (session ended; this record is final)
                      </span>
                    )}
                  </span>
                ),
              },
              ...(bill.source_license_notes
                ? [
                    {
                      label: "Source notes",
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
        </div>
      </section>
    </article>
  );
}
