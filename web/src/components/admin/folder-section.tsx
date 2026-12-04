import { cn } from "@/lib/utils";

/**
 * A dossier section filed under a manila tab. The tab is the section heading,
 * so the outline stays correct for screen readers.
 */
export function FolderSection({
  id,
  title,
  label,
  children,
  className,
  tone = "manila",
}: {
  id: string;
  title: string;
  /** Short filing code shown on the tab, e.g. "02". Decorative. */
  label?: string;
  children: React.ReactNode;
  className?: string;
  tone?: "manila" | "plain";
}) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className={className}>
      <h2
        id={`${id}-heading`}
        className={cn(
          "relative inline-flex max-w-full items-baseline gap-3 border border-b-0 px-4 pt-2 pb-1.5 text-lg sm:text-xl",
          tone === "manila" ? "border-folder-edge bg-folder" : "border-rule bg-surface-sunken",
        )}
      >
        {label && (
          <span aria-hidden="true" className="font-meta text-xs font-semibold text-ink-muted">
            {label}
          </span>
        )}
        <span className="min-w-0 hyphens-auto [overflow-wrap:anywhere]">{title}</span>
      </h2>
      <div className={cn("space-y-4 border-t-4 px-0 pt-4", tone === "manila" ? "border-folder" : "border-surface-sunken")}>{children}</div>
    </section>
  );
}
