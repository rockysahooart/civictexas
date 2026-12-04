import { HelpNote, HelpPanel } from "@/components/help/help-note";
import { Term } from "@/components/help/term";
import { parseAmendmentMarkup, truncateForDisplay, withSectionAnchors } from "@/lib/bill-text";

export function BillTextLegend() {
  return (
    <p className="text-sm text-ink-muted">
      <ins className="bill-add">Underlined text</ins> would be added to existing law and{" "}
      <del className="bill-del">struck-through text</del> would be removed. Screen readers announce these as inserted and
      deleted text.
    </p>
  );
}

/** Official bill text, typewritten, exactly as published. Guidance sits outside the document. */
export function BillText({ text, officialUrl }: { text: string; officialUrl: string | null }) {
  const { text: shown, truncated } = truncateForDisplay(text);
  const { segments, sections } = withSectionAnchors(parseAmendmentMarkup(shown));
  return (
    <div className="space-y-3">
      <HelpNote id="reading.markup" />
      {sections.length > 1 && (
        <HelpPanel title={`Sections in this version (${sections.length})`} disclosure="Jump to a section">
          <p>
            Most sections change one part of existing law; the last sections usually state the{" "}
            <Term id="term.effective-date">effective date</Term>. A section that removes law is a{" "}
            <Term id="reading.repealer">repealer</Term>.
          </p>
          <ol className="flex flex-wrap gap-1.5">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="meta inline-flex min-h-11 items-center border border-control bg-surface px-2.5 no-underline hover:bg-folder">
                  {s.label}
                </a>
              </li>
            ))}
          </ol>
        </HelpPanel>
      )}
      <div
        className="ledger max-h-[75vh] overflow-auto border border-rule-strong bg-surface px-4 py-5 shadow-[4px_4px_0_var(--surface-sunken)] sm:px-8"
        tabIndex={0}
        role="region"
        aria-label="Official bill text"
      >
        <div className="mx-auto max-w-[72ch] font-document text-[length:var(--text-document)] leading-[1.55] break-words whitespace-pre-wrap">
          {segments.map((segment, i) =>
            segment.kind === "anchor" ? (
              <span key={i} id={segment.id} className="scroll-mt-4" />
            ) : segment.kind === "add" ? (
              <ins key={i} className="bill-add">
                {segment.text}
              </ins>
            ) : segment.kind === "del" ? (
              <del key={i} className="bill-del">
                {segment.text}
              </del>
            ) : (
              <span key={i}>{segment.text}</span>
            ),
          )}
        </div>
      </div>
      {truncated && (
        <p className="text-sm">
          This version is long, so only the beginning is shown here.{" "}
          {officialUrl && (
            <a href={officialUrl} className="link">
              Read the full official text
            </a>
          )}
        </p>
      )}
    </div>
  );
}
