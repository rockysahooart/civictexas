import Link from "next/link";
import { SUMMARY_METHOD_HREF, type Provenance } from "@/lib/explanations";
import { formatTimestampDate } from "@/lib/format";

/**
 * One concise attribution line for a summary: the version it describes, that it
 * was checked against the official text, when it was published, and a link to
 * the full method on Sources & Transparency, which is the only place the use of
 * AI is described. Never mention AI or a model here, and never imply that a
 * person wrote the summary or that it had professional or legal review.
 */
export function Attribution({
  provenance,
  id,
}: {
  provenance: Provenance;
  id?: string;
}) {
  return (
    <p id={id} className="text-body text-ink-muted">
      Summary of the {provenance.versionDescription} version, checked against the bill text
      {provenance.reviewedAt ? ` on ${formatTimestampDate(provenance.reviewedAt)}` : ""}. If they differ, the bill
      text is what counts.{" "}
      <Link href={SUMMARY_METHOD_HREF} className="link">
        How we write summaries
      </Link>
    </p>
  );
}

/** What the summary can't settle from the text, kept one click away but never dropped. */
export function Uncertainties({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <details className="disclosure measure">
      <summary>What this summary can&apos;t tell you ({items.length})</summary>
      <ul className="ml-5 list-disc space-y-1.5 pt-2 pb-2">
        {items.map((u, i) => (
          <li key={i}>{u}</li>
        ))}
      </ul>
    </details>
  );
}

export function Cites({ citations }: { citations: { section: string }[] }) {
  if (!citations?.length) return null;
  // A statement can quote one section more than once; name each section once.
  const sections = [...new Set(citations.map((c) => c.section))];
  return (
    <span className="meta ml-1 text-ink-muted">
      ({sections.join(", ")})
    </span>
  );
}
