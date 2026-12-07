import Link from "next/link";
import { getFreshness, getSessions } from "@/lib/bills";
import { formatDateTime } from "@/lib/format";
import { recordFreshness } from "@/lib/freshness";

/**
 * When the records were last checked against the official source: the most recent check of a session still in
 * progress, in words, with a green square (red when a check is overdue, which is different from the Legislature
 * publishing nothing new). Links to the sync status on the Sources page. Streams in; never blocks a page.
 */
export async function FreshnessChip() {
  let state: { text: string; stale: boolean };
  try {
    const [sessions, freshness] = await Promise.all([getSessions(), getFreshness()]);
    const checks = sessions
      .map((s) => {
        const f = freshness.find((x) => x.session_id === s.id);
        if (!f?.last_successful_at) return null;
        const { stale, final } = recordFreshness({ billSyncedAt: null, sessionCheckedAt: f.last_successful_at, sessionEndDate: s.end_date });
        return { at: new Date(f.last_successful_at), stale, final };
      })
      .filter((c): c is { at: Date; stale: boolean; final: boolean } => c !== null);
    const live = checks.filter((c) => !c.final);
    const shown = (live.length > 0 ? live : checks).sort((a, b) => b.at.getTime() - a.at.getTime());
    const latest = shown[0];
    const stale = live.some((c) => c.stale);
    state = latest
      ? { text: stale ? `Update delayed · last ${formatDateTime(latest.at)}` : `Updated ${formatDateTime(latest.at)}`, stale }
      : { text: "Not yet updated", stale: false };
  } catch {
    state = { text: "Update status unavailable", stale: true };
  }
  return (
    <Link href="/transparency#sync" className="inline-flex min-h-11 items-center gap-2 text-small text-ink-muted no-underline hover:text-ink hover:underline">
      <span aria-hidden="true" className={state.stale ? "size-2 shrink-0 bg-accent" : "size-2 shrink-0 bg-green"} />
      {state.text}
    </Link>
  );
}
