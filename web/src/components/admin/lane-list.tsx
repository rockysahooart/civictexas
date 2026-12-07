import Link from "next/link";
import { keepLastWordsTogether } from "@/lib/typography";

/**
 * Homepage section modules: a section heading under a 2px ink rule heads a
 * register in the reading column (columns 1-8 on desktop); short context sits under the bar; Help Mode
 * slips go in the margin (columns 9-12), the same frame as a bill page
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
      <h2 id={`${id}-heading`} className="doc-section__head section-head type-section">
        {title}
      </h2>
      {help && <div className="help-only doc-section__margin">{help}</div>}
      <div className="doc-section__body min-w-0">
        {note && <div className="mb-3 space-y-1 text-sm text-ink-muted">{note}</div>}
        {children}
      </div>
    </section>
  );
}

/** A02 ledger register under its section rule: every entry has a hairline below. */
export function LaneList({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <ol aria-label={label} data-register>
      {children}
    </ol>
  );
}

/**
 * One record as an A02 ledger entry, the same shape as a directory entry: the bill
 * number (Inter SemiBold 20, underlined) and session in a 200px column; the
 * official caption in the serif with any detail under it; the stamp and the last
 * action in a 260px column. Columns are aligned by whitespace, not divided by
 * rules; a hairline closes each entry. Phones stack the columns. The whole entry
 * is one link target (.entry-link), with the identifier as the link text.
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
  /** Status stamp in the right column. */
  stamp?: React.ReactNode;
  main: React.ReactNode;
  detail?: React.ReactNode;
  status?: React.ReactNode;
  date?: React.ReactNode;
  headingLevel?: 2 | 3;
}) {
  const Heading = href ? (headingLevel === 2 ? "h2" : "h3") : "p";
  return (
    <li className="group relative grid gap-x-[var(--grid-gap)] gap-y-2 border-b border-rule py-[var(--space-row)] md:grid-cols-[12.5rem_minmax(0,1fr)_16.25rem]">
      <Heading className="flex items-baseline gap-x-2">
        {href ? (
          <Link href={href} className="entry-link type-bill-number underline decoration-rule decoration-1 underline-offset-4 group-hover:decoration-ink">
            {identifier}
            {srContext && <span className="sr-only">{srContext}</span>}
          </Link>
        ) : (
          <span className="type-bill-number">{identifier}</span>
        )}
        {tag && (
          <span aria-hidden="true" className="meta text-ink-muted">
            {tag}
          </span>
        )}
      </Heading>
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="type-official measure">{typeof main === "string" ? keepLastWordsTogether(main) : main}</p>
        {detail && <p className="text-sm leading-normal text-ink-muted">{detail}</p>}
      </div>
      {(stamp || status || date) && (
        <div className="flex flex-col items-start gap-1.5">
          {stamp}
          {(status || date) && (
            <p className="meta text-ink-muted">
              {date}
              {status && date && " · "}
              {status}
            </p>
          )}
        </div>
      )}
    </li>
  );
}
