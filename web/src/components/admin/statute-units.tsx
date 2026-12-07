const SHOWN = 8;

const keepTogether = (u: string) => u.replace(/(Section|Chapter|Subchapter|Article) /g, "$1 ");

/**
 * "Amends Section 1.01 · Section 2.03 …" for one code. Long lists show the first
 * few references and fold the rest into a disclosure, so a large bill's list of
 * changed sections doesn't bury the rest of the page. Every reference stays
 * available, in the order the bill gives them.
 */
export function StatuteUnits({ verb, units }: { verb: "Amends" | "Repeals"; units: string[] }) {
  if (units.length === 0) return null;
  const head = units.slice(0, SHOWN).map(keepTogether);
  const rest = units.slice(SHOWN).map(keepTogether);
  return (
    <div>
      <p>
        <span className="font-sans text-ink-muted">{verb} </span>
        {head.join(" · ")}
        {rest.length > 0 && " ·"}
      </p>
      {rest.length > 0 && (
        <details className="group">
          <summary className="min-h-11 py-2 font-sans font-semibold">
            Show {rest.length} more <span className="sr-only">{verb === "Amends" ? "amended" : "repealed"} references</span>
          </summary>
          <p>{rest.join(" · ")}</p>
        </details>
      )}
    </div>
  );
}
