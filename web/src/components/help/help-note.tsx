import { formatDate } from "@/lib/format";
import { helpEntry, type HelpEntry } from "@/lib/help/registry";
import { cn } from "@/lib/utils";

/**
 * A reference slip: a registry entry shown in the margin of a record when Help
 * Mode is on. Server-rendered and hidden by CSS when Help Mode is off.
 */
export function HelpNote({
  id,
  entry: given,
  className,
  children,
}: {
  id?: string;
  entry?: HelpEntry;
  className?: string;
  /** Extra, record-specific guidance derived from verified data. */
  children?: React.ReactNode;
}) {
  const entry = given ?? helpEntry(id!);
  return (
    <aside
      className={cn("help-only border-l-4 border-help-border bg-help px-4 py-3 text-sm", className)}
      aria-label={`Help: ${entry.term}`}
    >
      <p className="filing-label text-accent-deep">Reference note · {entry.term}</p>
      <p className="mt-1 max-w-prose">{entry.short}</p>
      {children && <div className="mt-2 max-w-prose space-y-1">{children}</div>}
      {entry.long && (
        <details className="mt-2">
          <summary className="font-semibold underline decoration-dotted underline-offset-4">More about {entry.term.toLowerCase()}</summary>
          <p className="mt-1 max-w-prose">{entry.long}</p>
        </details>
      )}
      <HelpSourceLine entry={entry} />
    </aside>
  );
}

export function HelpSourceLine({ entry }: { entry: HelpEntry }) {
  return (
    <p className="meta mt-2 text-ink-muted">
      Source:{" "}
      <a href={entry.source.url} className="link">
        {entry.source.label}
      </a>{" "}
      · Reviewed {formatDate(entry.reviewed)}
    </p>
  );
}

/** Longer guidance, collapsed by default so it never crowds the record on mobile. */
export function HelpPanel({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <details className={cn("help-only border-l-4 border-help-border bg-help px-4 py-3 text-sm", className)}>
      <summary className="filing-label text-accent-deep">Reading guide · {title}</summary>
      <div className="mt-2 max-w-prose space-y-2">{children}</div>
    </details>
  );
}
