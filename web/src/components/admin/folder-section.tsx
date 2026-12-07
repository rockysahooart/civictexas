import { cn } from "@/lib/utils";

/**
 * A major section of a page: a ruled editorial heading followed by its
 * content. The heading is a real h2 (or h3), so the outline stays correct for
 * screen readers whatever its visual size.
 *
 * `size="section"` is A02's black part bar; `size="subsection"` (Inter Medium 16)
 * suits columns of a directory, where several sections sit side by side.
 */
export function FolderSection({
  id,
  title,
  children,
  className,
  size = "section",
  level = 2,
  aside,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
  className?: string;
  size?: "section" | "subsection";
  level?: 2 | 3;
  /** A short link or count set flush right on the heading line. */
  aside?: React.ReactNode;
  /** @deprecated Filing codes were removed in the editorial pass; ignored. */
  label?: string;
  /** @deprecated Ignored. */
  tone?: "manila" | "plain";
}) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className={cn("min-w-0", className)}>
      <div className={cn("flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1", size === "section" && "section-head")}>
        <Heading id={`${id}-heading`} className={cn("min-w-0", size === "section" ? "type-section flex-1" : "type-record")}>
          {title}
        </Heading>
        {aside && <div className="text-body">{aside}</div>}
      </div>
      <div className={cn("space-y-4", size === "section" ? "pt-6" : "pt-4")}>{children}</div>
    </section>
  );
}
