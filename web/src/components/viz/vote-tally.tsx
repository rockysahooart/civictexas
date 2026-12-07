import { type Category, type Threshold, VOTE_CATEGORIES } from "@/lib/legislature";
import { Mark, MarkDefs } from "./marks";

type Counts = { yeas: number | null; nays: number | null; present_not_voting: number | null; absent: number | null };

const cat = (key: string) => VOTE_CATEGORIES.find((c) => c.key === key)!;

/**
 * Official totals as one ruled bar, with the passage threshold marked when the
 * rule and the record allow it. Used when only totals exist, and above every
 * seat diagram. The numbers are always written out beneath the bar.
 */
export function VoteTally({
  counts,
  threshold,
  prefix,
  absentLabel = "Absent or excused",
  yeaLabel = "Yeas",
  nayLabel = "Nays",
}: {
  counts: Counts;
  threshold?: Threshold | null;
  /** Unique id prefix for patterns. */
  prefix: string;
  absentLabel?: string;
  yeaLabel?: string;
  nayLabel?: string;
}) {
  if (counts.yeas === null) return null;
  const parts: { category: Category; label: string; n: number }[] = [
    { category: cat("yea"), label: yeaLabel, n: counts.yeas },
    { category: cat("nay"), label: nayLabel, n: counts.nays ?? 0 },
    { category: cat("present_not_voting"), label: "Present, not voting", n: counts.present_not_voting ?? 0 },
    { category: cat("absent"), label: absentLabel, n: counts.absent ?? 0 },
  ];
  const total = parts.reduce((a, p) => a + p.n, 0);
  if (total === 0) return null;
  const marker = threshold?.required != null ? Math.min((threshold.required / total) * 100, 100) : null;

  return (
    <div className="space-y-1.5">
      <div role="img" aria-label={summary(parts, threshold)} className={marker !== null ? "relative pt-5" : "relative"}>
        <div className="tally-bar flex h-4 w-full border border-ink" aria-hidden="true">
          {parts.map((p) =>
            p.n > 0 ? (
              <span
                key={p.category.key}
                className={`tally-${p.category.fill} relative block h-full border-r border-ink last:border-r-0`}
                style={{ width: `${(p.n / total) * 100}%`, ["--c" as string]: p.category.color }}
              />
            ) : null,
          )}
        </div>
        {marker !== null && (
          <span aria-hidden="true" data-viz="threshold" className="absolute top-0 bottom-[-4px] w-0 border-l-2 border-ink" style={{ left: `${marker}%` }}>
            <span
              className={`meta absolute top-0 whitespace-nowrap text-sm leading-none font-medium ${marker > 60 ? "right-1.5" : "left-1.5"}`}
            >
              {threshold!.required} needed
            </span>
          </span>
        )}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {parts.map((p) => (
          <li key={p.category.key} className="flex items-center gap-1.5">
            <svg viewBox="0 0 12 12" className="size-3.5 shrink-0" aria-hidden="true">
              <MarkDefs prefix={`${prefix}-k`} categories={[p.category]} />
              <Mark prefix={`${prefix}-k`} category={p.category} x={6} y={6} r={5} />
            </svg>
            <span>
              <span className="meta font-medium">{p.n}</span> {p.label.toLowerCase()}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function summary(parts: { label: string; n: number }[], threshold?: Threshold | null): string {
  const counts = parts.map((p) => `${p.n} ${p.label.toLowerCase()}`).join(", ");
  return threshold?.required != null ? `${counts}. ${threshold.required} yeas were needed (${threshold.basis}).` : `${counts}.`;
}
