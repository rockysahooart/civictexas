import { cn } from "@/lib/utils";

/**
 * A02 page title: a folder kicker ("Folder B · Register of bills"), the
 * Inter Bold 44→64 headline, a 20px lede at most 45rem wide, 12px apart.
 * `display` is reserved for the homepage headline.
 */
export function PageHeader({
  title,
  kicker,
  lead,
  meta,
  display = false,
  children,
  className,
  titleClassName,
}: {
  title: React.ReactNode;
  /** Kicker above the title, e.g. folderKicker("/bills"). */
  kicker?: React.ReactNode;
  lead?: React.ReactNode;
  /** Compact administrative metadata under the title (identifiers, dates, counts). */
  meta?: React.ReactNode;
  display?: boolean;
  children?: React.ReactNode;
  className?: string;
  titleClassName?: string;
}) {
  return (
    <header className={cn("space-y-3", className)}>
      {kicker && <p className="type-label text-kraft">{kicker}</p>}
      <h1 className={cn(display ? "type-display max-w-[var(--measure-title)]" : "type-title max-w-[var(--measure-title)]", titleClassName)}>{title}</h1>
      {lead && <div className="type-lede max-w-[var(--measure)] text-ink">{lead}</div>}
      {meta && <div className="text-body text-ink-muted">{meta}</div>}
      {children}
    </header>
  );
}

/** A02 definition rows: an 11px capital label in a 160px column, the value in Inter 14,
 *  12px above and below, a filing-gray hairline under each row. */
export function MetaList({ items, className }: { items: { label: string; value: React.ReactNode }[]; className?: string }) {
  return (
    <dl className={cn("text-body", className)}>
      {items.map((it) => (
        <div key={it.label} className="grid gap-x-6 gap-y-1 border-b border-rule py-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
          <dt className="type-label pt-px text-ink-muted">{it.label}</dt>
          <dd className="min-w-0 [overflow-wrap:anywhere]">{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}
