import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Homepage section modules and their list rows, on one set of fixed lanes.
 *
 * Desktop (12 columns): the heading spans the full width; under it, columns 1–3
 * hold the section's note and links, and columns 4–12 hold the list. Rows use
 * CSS subgrid, so their lanes are the page's own columns:
 *
 *   1–3 note | 4–5 identifier | 6–10 caption or action | 11–12 status and date
 *
 * Tablet (8 columns): the note sits above the list; rows keep the lanes as
 *   1–2 identifier | 3–6 caption | 7–8 status and date.
 * Mobile (4 columns): identifier and status share the first line; caption and
 *   dates run full width below.
 */
export function SectionModule({
  id,
  title,
  note,
  children,
}: {
  id: string;
  title: string;
  /** Short context and links, set in the left lane on desktop. */
  note?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="grid-page gap-y-4 border-t-2 border-ink pt-3 lg:gap-y-6">
      <h2 id={`${id}-heading`} className="type-section col-span-full">
        {title}
      </h2>
      {note && (
        <div className="col-span-full space-y-2 text-sm text-ink-muted md:col-span-6 lg:col-span-3">{note}</div>
      )}
      <div
        className={cn(
          "col-span-full min-w-0 md:grid md:grid-cols-subgrid lg:col-span-9 lg:col-start-4",
          !note && "lg:row-start-2",
        )}
      >
        {children}
      </div>
    </section>
  );
}

/** A ruled list whose rows inherit the module's lanes. */
export function LaneList({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <ol aria-label={label} className="col-span-full border-t border-rule md:grid md:grid-cols-subgrid">
      {children}
    </ol>
  );
}

/**
 * One record: the whole row is a single link target (.entry-link), with the
 * identifier as the link text.
 */
export function LaneRow({
  href,
  identifier,
  srContext,
  tag,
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
  /** Small muted marker after the identifier, e.g. the session code. */
  tag?: string;
  main: React.ReactNode;
  detail?: React.ReactNode;
  status?: React.ReactNode;
  date?: React.ReactNode;
  headingLevel?: 2 | 3;
}) {
  const Heading = href ? (headingLevel === 2 ? "h2" : "h3") : "p";
  return (
    <li className="group relative grid grid-cols-4 gap-x-4 gap-y-1 border-b border-rule py-4 transition-colors has-[a]:hover:border-ink md:col-span-full md:grid-cols-subgrid md:gap-x-6 lg:gap-x-8">
      <Heading className="col-span-2 self-baseline text-lg font-medium leading-snug">
        {href ? (
          <Link
            href={href}
            className="entry-link font-meta underline decoration-rule decoration-1 underline-offset-4 group-hover:decoration-ink"
          >
            {identifier}
            {srContext && <span className="sr-only">{srContext}</span>}
          </Link>
        ) : (
          <span className="font-meta">{identifier}</span>
        )}
        {tag && (
          <span aria-hidden="true" className="ml-2 font-meta text-xs font-normal text-ink-muted">
            {tag}
          </span>
        )}
      </Heading>
      <div className="col-span-2 self-baseline text-right text-sm md:order-last md:col-span-2 md:text-left">
        {status && <p className="leading-snug">{status}</p>}
        {date && <p className="meta leading-snug text-ink-muted">{date}</p>}
      </div>
      <div className="col-span-full self-baseline md:col-span-4 lg:col-span-5">
        <p className="leading-snug text-pretty">{main}</p>
        {detail && <p className="mt-1 text-sm text-ink-muted">{detail}</p>}
      </div>
    </li>
  );
}
