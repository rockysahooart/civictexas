import { helpEntry, helpKind, helpKindLabel, type HelpEntry, type HelpKind } from "@/lib/help/registry";
import { cn } from "@/lib/utils";

/**
 * A Help Mode slip (Figma: Help Mode v1, 09.3 Components): a manila note with a
 * colored rule, a small label naming its kind, the term, one plain sentence,
 * an optional "Learn more" disclosure and the outside source it was written from.
 * Server-rendered and hidden by CSS when Help Mode is off.
 */
export function HelpNote({
  id,
  entry: given,
  kind: givenKind,
  className,
  children,
}: {
  id?: string;
  entry?: HelpEntry;
  kind?: HelpKind;
  className?: string;
  /** Extra, record-specific guidance derived from verified data. */
  children?: React.ReactNode;
}) {
  const entry = given ?? helpEntry(id!);
  const kind = givenKind ?? helpKind(entry.id);
  return (
    <aside
      className={cn("help-only help-note", className)}
      data-kind={kind}
      aria-label={`Help: ${entry.term}`}
    >
      <p className="help-note__kicker">{helpKindLabel(kind, entry.id)}</p>
      <p className="help-note__title">{entry.term}</p>
      <p className="mt-1">{entry.short}</p>
      {children && <div className="mt-2 space-y-1">{children}</div>}
      {entry.long && (
        <details className="mt-2">
          <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2">
            <span className="font-semibold">Learn more</span>
            <span className="text-small text-ink-muted">formal terms and details</span>
          </summary>
          <p className="mt-1">{entry.long}</p>
        </details>
      )}
      <HelpSourceLine entry={entry} />
    </aside>
  );
}

/**
 * Names the outside authority an explanation was written from. Entries describing
 * this site itself (their source is one of our own pages) carry no citation: a page
 * citing itself verifies nothing.
 */
export function HelpSourceLine({ entry }: { entry: HelpEntry }) {
  if (entry.source.url.startsWith("/")) return null;
  return (
    <p className="help-note__source">
      <a href={entry.source.url} className="link">
        {entry.source.label}
      </a>
    </p>
  );
}

/** Longer guidance written for one place, set as a slip with a disclosure. */
export function HelpPanel({
  title,
  children,
  className,
  disclosure,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
  /** When set, the body opens on request under a summary with this text. */
  disclosure?: string;
}) {
  return (
    <aside className={cn("help-only help-note", className)} data-kind="guide" aria-label={`Help: ${title}`}>
      <p className="help-note__kicker">How to read it</p>
      <p className="help-note__title">{title}</p>
      {disclosure ? (
        <details className="mt-1">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold">{disclosure}</summary>
          <div className="mt-1 space-y-2">{children}</div>
        </details>
      ) : (
        <div className="mt-1 space-y-2">{children}</div>
      )}
    </aside>
  );
}
