import { cn } from "@/lib/utils";

/**
 * One section of a bill page, the shared template every bill uses whatever its
 * status, summary or length (see .doc-section in globals.css and
 * docs/design-system.md "Bill page template").
 *
 * - No box, rule or accent bar: whitespace (--space-section between sections,
 *   --space-block inside) separates content.
 * - Reading content sits in columns 1-8 on desktop.
 * - `margin` holds Help Mode slips: columns 9-12 on desktop, under the heading
 *   below that. The margin column exists with Help Mode off too, so switching
 *   never reflows the text.
 */
export function DocSection({
  id,
  title,
  margin,
  children,
  className,
}: {
  id: string;
  title: string;
  margin?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className={cn("doc-section", className)}>
      <h2 id={`${id}-heading`} className="doc-section__head type-section">
        {title}
      </h2>
      {margin && <div className="help-only doc-section__margin">{margin}</div>}
      <div className="doc-section__body min-w-0">{children}</div>
    </section>
  );
}
