/**
 * The bill page's section index, set as A02's segmented index tabs: joined
 * boxes outlined 1px in ink on card stock, a kraft mono part letter, the label in
 * Inter Medium 14. It stays under the header while reading; on phones the row
 * scrolls sideways and its right edge fades so readers can see it continues.
 * Every tab is 44px tall.
 */
export function DossierNav({ items }: { items: { id: string; label: string; part?: string }[] }) {
  return (
    <nav
      aria-label="Sections of this record"
      className="sticky-under-masthead z-20 -mx-[var(--page-inline)] bg-paper px-[var(--page-inline)] py-2"
    >
      <ul className="flex overflow-x-auto pr-8 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] [scrollbar-width:thin] sm:pr-0 sm:[mask-image:none]">
        {items.map((item) => (
          <li key={item.id} className="-ml-px shrink-0 first:ml-0">
            <a
              href={`#${item.id}`}
              className="inline-flex min-h-11 items-center gap-2 border border-ink bg-surface px-3.5 text-sm font-medium whitespace-nowrap no-underline hover:bg-folder"
            >
              {item.part && (
                <span aria-hidden="true" className="type-label text-kraft">
                  {item.part}
                </span>
              )}
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
