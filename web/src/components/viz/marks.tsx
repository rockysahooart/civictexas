import type { Category } from "@/lib/legislature";

/**
 * SVG defs for patterned fills. Each figure renders its own defs with a unique
 * prefix so pages with several figures don't share ids.
 */
export function MarkDefs({ prefix, categories }: { prefix: string; categories: Category[] }) {
  return (
    <defs>
      {categories
        .filter((c) => c.fill === "hatch")
        .map((c) => (
          <pattern
            key={c.key}
            id={`${prefix}-hatch-${c.key}`}
            width="2.4"
            height="2.4"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="2.4" height="2.4" fill="var(--surface)" />
            <rect width="1.4" height="2.4" fill={c.color} />
          </pattern>
        ))}
    </defs>
  );
}

/** One seat or legend mark. `r` is the radius in SVG units. */
export function Mark({
  prefix,
  category,
  x,
  y,
  r,
  selected = false,
}: {
  prefix: string;
  category: Category;
  x: number;
  y: number;
  r: number;
  selected?: boolean;
}) {
  const sw = Math.max(r * 0.22, 0.5);
  const common = { cx: x, cy: y, r: r - sw / 2 };
  return (
    <g className="seat-mark">
      {category.fill === "solid" && <circle {...common} fill={category.color} stroke={category.color} strokeWidth={sw} />}
      {category.fill === "hatch" && (
        <circle {...common} fill={`url(#${prefix}-hatch-${category.key})`} stroke={category.color} strokeWidth={sw} />
      )}
      {category.fill === "dots" && (
        <>
          <circle {...common} fill="var(--surface)" stroke={category.color} strokeWidth={sw} />
          <circle cx={x} cy={y} r={r * 0.32} fill={category.color} />
        </>
      )}
      {category.fill === "outline" && <circle {...common} fill="var(--surface)" stroke={category.color} strokeWidth={sw} />}
      {category.fill === "dashed" && (
        <circle
          {...common}
          fill="var(--surface)"
          stroke={category.color}
          strokeWidth={sw}
          strokeDasharray={`${r * 0.5} ${r * 0.35}`}
        />
      )}
      {category.fill === "slash" && (
        <>
          <circle {...common} fill="var(--surface)" stroke={category.color} strokeWidth={sw} />
          <line
            x1={x - r * 0.6}
            y1={y + r * 0.6}
            x2={x + r * 0.6}
            y2={y - r * 0.6}
            stroke={category.color}
            strokeWidth={sw}
          />
        </>
      )}
      {selected && (
        <circle cx={x} cy={y} r={r + sw * 2.2} fill="none" stroke="var(--ink)" strokeWidth={sw * 1.6} />
      )}
    </g>
  );
}

/** Legend: one row per category with its mark, label and count. */
export function Legend({
  prefix,
  items,
  title = "Key",
}: {
  prefix: string;
  items: { category: Category; count: number }[];
  title?: string;
}) {
  return (
    <div>
      <p className="filing-label text-ink-muted">{title}</p>
      <ul className="mt-1 grid grid-cols-1 gap-x-4 gap-y-1 text-sm min-[420px]:grid-cols-2">
        {items.map(({ category, count }) => (
          <li key={category.key} className="flex items-center gap-2">
            <svg viewBox="0 0 12 12" className="size-4 shrink-0" aria-hidden="true">
              <MarkDefs prefix={`${prefix}-lg`} categories={[category]} />
              <Mark prefix={`${prefix}-lg`} category={category} x={6} y={6} r={5} />
            </svg>
            <span>
              {category.label} <span className="meta text-ink-muted">{count}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
