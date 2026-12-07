import { cn } from "@/lib/utils";

/**
 * One independently expandable part of "Explore the record". A native
 * <details>, so it works without JavaScript and is announced as expandable.
 * The summary carries a real heading for the document outline; a note
 * states what is inside. Rows are ruled in filing gray, as A02's registers.
 * Links to the panel's id open it (see OpenOnHash).
 */
export function RecordPanel({
  id,
  title,
  note,
  open = false,
  children,
  className,
}: {
  id: string;
  title: string;
  /** A short fact shown on the closed panel, e.g. "23 record votes". */
  note?: React.ReactNode;
  open?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <details id={id} open={open} className={cn("group border-b border-rule", className)}>
      <summary className="flex min-h-14 cursor-pointer list-none items-baseline justify-between gap-x-6 gap-y-1 py-3.5 [&::-webkit-details-marker]:hidden">
        <h3 className="type-record">{title}</h3>
        <span className="flex shrink-0 items-baseline gap-3 text-ink-muted">
          {note && <span className="meta hidden sm:inline">{note}</span>}
          <span aria-hidden="true" className="tabular-nums text-lg leading-none text-ink group-open:hidden">
            +
          </span>
          <span aria-hidden="true" className="hidden tabular-nums text-lg leading-none text-ink group-open:inline">
            −
          </span>
        </span>
      </summary>
      <div className="space-y-4 pt-2 pb-8">{children}</div>
    </details>
  );
}
