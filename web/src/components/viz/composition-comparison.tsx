import { CHAMBER_SEATS, type Chamber, PARTY_CATEGORIES, PARTY_ORDER } from "@/lib/legislature";
import { MarkDefs } from "./marks";

type Row = { legislature: string; chamber: Chamber; parties: Record<string, number>; unmatched: number };

/**
 * Party composition of each chamber across Legislatures, as ruled bars of equal
 * length (the chamber's seats), so Legislatures compare directly. Seats with no
 * member record are drawn as empty dashed space, not as vacancies.
 */
export function CompositionComparison({ rows, prefix }: { rows: Row[]; prefix: string }) {
  const cats = PARTY_CATEGORIES;
  return (
    <div className="space-y-3">
      {rows.map((r) => {
        const seats = CHAMBER_SEATS[r.chamber];
        const parts = [
          ...PARTY_ORDER.map((p) => ({ key: p, n: r.parties[p] ?? 0 })),
          { key: "other_party", n: Object.entries(r.parties).filter(([p]) => !PARTY_ORDER.includes(p)).reduce((a, [, n]) => a + n, 0) },
          { key: "party_unknown", n: r.unmatched },
        ].filter((p) => p.n > 0);
        const recorded = parts.reduce((a, p) => a + p.n, 0);
        const scale = Math.max(seats, recorded);
        let x = 0;
        const label = `${r.legislature}, ${r.chamber === "house" ? "House" : "Senate"}: ${parts
          .map((p) => `${p.n} ${cats.find((c) => c.key === p.key)?.label ?? p.key}`)
          .join(", ")}${recorded < seats ? `, ${seats - recorded} seats with no member record` : ""}, of ${seats} seats.`;
        return (
          <div key={r.legislature + r.chamber} className="space-y-1">
            <p className="text-body">
              <span className="font-semibold">{r.legislature}</span> · {r.chamber === "house" ? "House" : "Senate"}{" "}
              <span className="meta text-ink-muted">({seats} seats)</span>
            </p>
            <svg viewBox="0 0 200 12" className="w-full" role="img" aria-label={label}>
              <MarkDefs prefix={`${prefix}-${r.chamber}`} categories={cats} />
              <rect x={0} y={1} width={200} height={10} fill="none" stroke="var(--viz-none)" strokeWidth={0.4} strokeDasharray="1.5 1" />
              {parts.map((p) => {
                const c = cats.find((k) => k.key === p.key)!;
                const w = (p.n / scale) * 200;
                const el = (
                  <rect
                    key={p.key}
                    x={x}
                    y={1}
                    width={w}
                    height={10}
                    fill={c.fill === "solid" ? c.color : c.fill === "hatch" ? `url(#${prefix}-${r.chamber}-hatch-${c.key})` : "var(--surface)"}
                    stroke={c.color}
                    strokeWidth={0.5}
                  />
                );
                x += w;
                return el;
              })}
              {/* Majority line: more than half the chamber's seats. */}
              <line x1={100} x2={100} y1={0} y2={12} stroke="var(--ink)" strokeWidth={0.5} />
            </svg>
          </div>
        );
      })}
      <p className="meta text-ink-muted">The center rule marks half the chamber&apos;s seats.</p>
    </div>
  );
}
