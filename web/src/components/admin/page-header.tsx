import { cn } from "@/lib/utils";

/**
 * The editorial page header: one oversized, left-aligned title, then (only
 * when it orients the reader) a short lead and compact metadata. No eyebrow
 * labels. `display` is reserved for the homepage headline.
 */
export function PageHeader({
  title,
  lead,
  meta,
  display = false,
  children,
  className,
  titleClassName,
}: {
  title: React.ReactNode;
  lead?: React.ReactNode;
  /** Compact administrative metadata under the title (identifiers, dates, counts). */
  meta?: React.ReactNode;
  display?: boolean;
  children?: React.ReactNode;
  className?: string;
  titleClassName?: string;
}) {
  return (
    <header className={cn("space-y-[var(--space-stack)]", className)}>
      <h1 className={cn(display ? "type-display max-w-[21ch]" : "type-title max-w-[22ch]", titleClassName)}>{title}</h1>
      {lead && <div className="measure text-lg leading-snug text-ink sm:text-xl">{lead}</div>}
      {meta && <div className="text-sm text-ink-muted">{meta}</div>}
      {children}
    </header>
  );
}

/** Label–value pairs set as a compact ruled index: "Session 89R", "Filed Dec 2, 2026". */
export function MetaList({ items, className }: { items: { label: string; value: React.ReactNode }[]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-[max-content_minmax(0,1fr)]", className)}>
      {items.map((it) => (
        <div key={it.label} className="contents">
          <dt className="text-ink-muted">{it.label}</dt>
          <dd className="mb-1 min-w-0 [overflow-wrap:anywhere] sm:mb-0">{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}
