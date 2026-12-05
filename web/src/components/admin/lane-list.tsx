import Link from "next/link";
import { keepLastWordsTogether } from "@/lib/typography";

/**
 * Homepage section modules: A02's black part bar heads a register in the reading
 * column (columns 1-8 on desktop); short context sits under the bar; Help Mode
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
      <h2 id={`${id}-heading`} className="doc-section__head part-bar">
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

/** A02 ledger register: a 2px ink rule on top; every entry ruled in ink below. */
export function LaneList({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <ol aria-label={label} data-register className="border-t-2 border-ink">
      {children}
    </ol>
  );
}

/**
 * One record as an A02 ledger entry: the entry number and the bill number
 * (Plex SemiBold 20, underlined) in a 200px column; "Caption" over the caption
 * in Courier Prime 16/1.75; the stamp and the last action in a 260px column.
 * Columns are divided by filing-gray hairlines; phones stack them. The whole
 * entry is one link target (.entry-link), with the identifier as the link text.
 */
export function LaneRow({
  href,
  identifier,
  srContext,
  tag,
  entry,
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
  /** 1-based position in the register, shown as "Entry 001". */
  entry?: number;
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
    <li className="group relative grid border-b border-ink py-3 md:grid-cols-[12.5rem_minmax(0,1fr)_16.25rem] md:py-0">
      <div className="flex flex-col gap-1 py-1 md:py-3.5 md:pr-4">
        {(entry || tag) && (
          <p aria-hidden="true" className="type-label text-ink-muted">
            {[entry ? `Entry ${String(entry).padStart(3, "0")}` : null, tag].filter(Boolean).join(" · ")}
          </p>
        )}
        <Heading>
          {href ? (
            <Link href={href} className="entry-link type-bill-number underline underline-offset-4 [word-spacing:-0.25em] group-hover:text-accent-deep">
              {identifier}
              {srContext && <span className="sr-only">{srContext}</span>}
            </Link>
          ) : (
            <span className="type-bill-number [word-spacing:-0.25em]">{identifier}</span>
          )}
        </Heading>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5 py-1 md:border-l md:border-rule md:px-4 md:py-3.5">
        <p aria-hidden="true" className="type-label text-ink-muted max-md:sr-only">
          Caption{tag ? ` · ${tag}` : ""}
        </p>
        <p className="font-typewriter text-base leading-[1.75]">{typeof main === "string" ? keepLastWordsTogether(main) : main}</p>
        {detail && <p className="text-sm leading-normal text-ink-muted">{detail}</p>}
      </div>
      {(stamp || status || date) && (
        <div className="flex flex-col items-start gap-2 py-1 md:border-l md:border-rule md:py-3.5 md:pl-4">
          {stamp}
          {(status || date) && (
            <div className="space-y-0.5">
              <p className="type-label text-ink-muted">Last action</p>
              <p className="meta">
                {date}
                {status && date && " — "}
                {status}
              </p>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
