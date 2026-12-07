import { getFreshness, getSessions } from "@/lib/bills";
import { formatDateTime } from "@/lib/format";
import { recordFreshness } from "@/lib/freshness";

/**
 * A02 header "Freshness" chip (27:3110): when each session was last checked
 * against the official source, in small capitals inside a 1px ink box, with a
 * green square (red when our check is delayed, which is different from the Legislature publishing nothing new;
 * /transparency#sync says which). Streams in; never blocks a page.
 */
export async function FreshnessChip() {
  let rows: { text: string; stale: boolean }[];
  try {
    const [sessions, freshness] = await Promise.all([getSessions(), getFreshness()]);
    rows = sessions.map((s) => {
      const f = freshness.find((x) => x.session_id === s.id);
      if (!f?.last_successful_at) return { text: `${s.id} not yet checked`, stale: false };
      const { stale } = recordFreshness({ billSyncedAt: null, sessionCheckedAt: f.last_successful_at, sessionEndDate: s.end_date });
      return { text: `${s.id} ${formatDateTime(f.last_successful_at)}${stale ? " (check delayed)" : ""}`, stale };
    });
  } catch {
    return (
      <p className="type-label inline-flex items-center gap-2.5 border border-ink px-2.5 py-1.5 text-ink">
        <span aria-hidden="true" className="size-2 shrink-0 bg-accent" />
        Records status unavailable
      </p>
    );
  }
  const delayed = rows.some((r) => r.stale);
  const parts = rows.map((r) => r.text);
  return (
    <p className="type-label inline-flex items-center gap-2.5 border border-ink px-2.5 py-1.5 text-ink">
      <span aria-hidden="true" className={delayed ? "size-2 shrink-0 bg-accent" : "size-2 shrink-0 bg-green"} />
      <span>Last checked · {parts.join(" · ")}</span>
    </p>
  );
}
