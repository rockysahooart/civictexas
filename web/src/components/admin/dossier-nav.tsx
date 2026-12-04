/**
 * In-page index of dossier sections. On mobile it is a horizontally scrolling
 * row of tabs that stays under the masthead; each tab is 44px tall. The right
 * edge fades so readers can see the row continues.
 */
export function DossierNav({ items }: { items: { id: string; label: string }[] }) {
  return (
    <nav
      aria-label="Sections of this record"
      className="sticky top-[var(--masthead-h)] z-20 -mx-4 border-b border-rule bg-paper px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
    >
      <ul className="flex gap-1 overflow-x-auto py-1 pr-8 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] [scrollbar-width:thin] sm:pr-0 sm:[mask-image:none]">
        {items.map((item) => (
          <li key={item.id} className="shrink-0">
            <a
              href={`#${item.id}`}
              className="inline-flex min-h-11 items-center border border-transparent px-3 text-sm font-medium no-underline first:-ml-3 hover:border-folder-edge hover:bg-folder"
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
