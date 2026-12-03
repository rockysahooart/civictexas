import { Term } from "@/components/help/term";
import type { Action } from "@/lib/bills";
import { formatDate } from "@/lib/format";
import { actionHelpId } from "@/lib/help/status-guidance";

const ACTOR_LABELS: Record<string, string> = { house: "House", senate: "Senate", executive: "Governor", other: "Other" };

function ActionText({ description }: { description: string }) {
  const helpId = actionHelpId(description);
  return helpId ? <Term id={helpId}>{description}</Term> : <>{description}</>;
}

/** Official actions as a ruled ledger, newest first. Wording is exactly as recorded. */
export function ActivityTimeline({ actions, start = 0 }: { actions: Action[]; start?: number }) {
  return (
    <ol className="border-l-2 border-rule-strong" start={start + 1}>
      {actions.map((a) => (
        <li key={a.sequence} className="relative grid gap-x-4 border-b border-rule py-2.5 pl-4 sm:grid-cols-[8.5rem_5.5rem_1fr]">
          <span aria-hidden="true" className="absolute top-4 -left-[5px] size-2 bg-ink" />
          <span className="meta text-ink">{formatDate(a.action_date)}</span>
          <span className="filing-label text-ink-muted">{ACTOR_LABELS[a.actor] ?? ""}</span>
          <span className="text-[0.95rem]">
            <ActionText description={a.description} />
            {a.comment && <span className="meta text-ink-muted"> — {a.comment}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
