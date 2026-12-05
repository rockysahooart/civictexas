import { cn } from "@/lib/utils";

/**
 * One section of a bill page, the shared template every bill uses whatever its
 * status, summary or length (see .doc-section in globals.css and
 * docs/design-system.md "Bill page template").
 *
 * - `part` makes it one of the four questions: a kraft mono part letter over an
 *   oversized Inter Bold heading (.type-pillar), all four on one left edge with
 *   the same generous space above (.doc-section--pillar). Nothing else on the
 *   page is set this large, so the questions read as the page's spine.
 * - No box, rule or accent bar: type scale and whitespace do the work.
 * - Reading content sits in columns 1-8 on desktop.
 * - `margin` holds Help Mode slips: columns 9-12 on desktop, under the heading
 *   below that. The margin column exists with Help Mode off too, so switching
 *   never reflows the text.
 */
export function DocSection({
  id,
  title,
  part,
  margin,
  children,
  className,
}: {
  id: string;
  title: string;
  /** "A"–"D" for the four questions. */
  part?: string;
  margin?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className={cn("doc-section", part && "doc-section--pillar", className)}>
      <div className="doc-section__head">
        {part && (
          <p aria-hidden="true" className="type-label mb-3 text-kraft">
            Part {part}
          </p>
        )}
        <h2 id={`${id}-heading`} className={part ? "type-pillar" : "type-section"}>
          {title}
        </h2>
      </div>
      {margin && <div className="help-only doc-section__margin">{margin}</div>}
      <div className="doc-section__body min-w-0">{children}</div>
    </section>
  );
}
