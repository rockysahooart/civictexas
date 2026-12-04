import Link from "next/link";

/**
 * Homepage section modules and their lists, in Figma's home composition
 * (72:8712): the heading and list in the reading column (columns 1-8 on desktop),
 * Help Mode slips in the margin (columns 9-12), the same frame as a bill page
 * (.doc-section). The margin is reserved with Help Mode off, so switching never
 * reflows the list.
 */
export function SectionModule({
  id,
  title,
  note,
  help,
  children,
}: {
  id: string;
  title: string;
  /** Short context and links, set under the heading. */
  note?: React.ReactNode;
  /** Help Mode slips for the margin. */
  help?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="doc-section">
      <h2 id={`${id}-heading`} className="doc-section__head type-section">
        {title}
      </h2>
      {help && <div className="help-only doc-section__margin">{help}</div>}
      <div className="doc-section__body min-w-0">
        {note && <div className="mb-[var(--space-stack)] space-y-1 text-sm text-ink-muted">{note}</div>}
        {children}
      </div>
    </section>
  );
}

/** Figma "Recently filed": a list under a 1px ink rule; rows carry hairlines. */
export function LaneList({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <ol aria-label={label} className="border-t border-ink">
      {children}
    </ol>
  );
}

/**
 * One record, in Figma's index-entry anatomy: the mono bill number with its
 * session label and stamp on the first line, the caption in 14px, then mono
 * dates. The whole entry is one link target (.entry-link), with the identifier
 * as the link text.
 */
export function LaneRow({
  href,
  identifier,
  srContext,
  tag,
  stamp,
  main,
  detail,
  status,
  date,
  headingLevel = 3,
}: {
  /** Omit for a record that isn't a link (no heading either). */
  href?: string;
  identifier: string;
  /** Read after the identifier by screen readers, e.g. ", 90R session". */
  srContext?: string;
  /** Small label after the identifier, e.g. the session code. */
  tag?: string;
  /** Status stamp beside the identifier. */
  stamp?: React.ReactNode;
  main: React.ReactNode;
  detail?: React.ReactNode;
  status?: React.ReactNode;
  date?: React.ReactNode;
  headingLevel?: 2 | 3;
}) {
  const Heading = href ? (headingLevel === 2 ? "h2" : "h3") : "p";
  return (
    <li className="group relative flex flex-col gap-[var(--space-line)] border-b border-rule py-[var(--space-row)]">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-[var(--space-line)]">
        <Heading className="flex items-baseline gap-x-2.5">
          {href ? (
            <Link href={href} className="entry-link type-bill-number no-underline [word-spacing:-0.25em] group-hover:underline">
              {identifier}
              {srContext && <span className="sr-only">{srContext}</span>}
            </Link>
          ) : (
            <span className="type-bill-number [word-spacing:-0.25em]">{identifier}</span>
          )}
          {tag && (
            <span aria-hidden="true" className="type-label text-ink-muted">
              {tag}
            </span>
          )}
        </Heading>
        {stamp}
      </div>
      <p className="text-sm leading-normal text-pretty">{main}</p>
      {detail && <p className="text-sm leading-normal text-ink-muted">{detail}</p>}
      {(status || date) && (
        <p className="meta text-ink-muted">
          {status}
          {status && date && " "}
          {date}
        </p>
      )}
    </li>
  );
}
