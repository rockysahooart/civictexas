import { type Seat, VOTE_CATEGORIES, partyBreakdown } from "@/lib/legislature";

/**
 * How each party's members voted, as a table with a small proportional bar per
 * party. Party is supplementary (Open States); votes are from the journal.
 * Describes counts only: it says nothing about why anyone voted as they did.
 */
export function PartyBreakdown({ seats, caption }: { seats: Seat[]; caption: string }) {
  const rows = partyBreakdown(seats);
  const columns = VOTE_CATEGORIES.filter((c) => rows.some((r) => r.counts[c.key] > 0));
  if (rows.length === 0) return null;
  return (
    // On a phone the table can be wider than the screen: the scroll region takes focus, so keyboard users can scroll it.
    <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full min-w-[18rem] border-collapse text-body">
        <caption className="filing-label pb-1 text-left text-ink-muted">{caption}</caption>
        <thead>
          <tr className="border-b border-ink text-left">
            <th scope="col" className="py-1 pr-2 font-medium">
              Party
            </th>
            {columns.map((c) => (
              <th key={c.key} scope="col" className="py-1 pr-2 text-right font-medium">
                {c.label}
              </th>
            ))}
            <th scope="col" className="w-1/4 py-1 font-medium">
              <span className="sr-only">Share voting yea</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const yea = r.counts.yea ?? 0;
            const nay = r.counts.nay ?? 0;
            return (
              <tr key={r.party} className="border-b border-rule">
                <th scope="row" className="py-1 pr-2 text-left font-normal">
                  {r.party} <span className="meta text-ink-muted">({r.total})</span>
                </th>
                {columns.map((c) => (
                  <td key={c.key} className="meta py-1 pr-2 text-right">
                    {r.counts[c.key]}
                  </td>
                ))}
                <td className="py-1" aria-hidden="true">
                  <svg viewBox="0 0 100 6" className="h-2 w-full" preserveAspectRatio="none">
                    <rect x={0} y={0} width={100} height={6} fill="var(--surface-sunken)" />
                    <rect x={0} y={0} width={(yea / r.total) * 100} height={6} fill="var(--vote-yea)" />
                    <rect x={(yea / r.total) * 100} y={0} width={(nay / r.total) * 100} height={6} fill="var(--vote-nay)" />
                  </svg>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
