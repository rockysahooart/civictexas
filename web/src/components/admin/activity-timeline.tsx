import { Term } from "@/components/help/term";
import type { Action } from "@/lib/bills";
import { formatDate } from "@/lib/format";
import { actionHelpId } from "@/lib/help/status-guidance";
import { keepLastWordsTogether } from "@/lib/typography";

const ACTOR_LABELS: Record<string, string> = { house: "House", senate: "Senate", executive: "Governor", other: "Other" };

function ActionText({ description }: { description: string }) {
  const helpId = actionHelpId(description);
  const text = keepLastWordsTogether(description);
  return helpId ? <Term id={helpId}>{text}</Term> : <>{text}</>;
}

/**
 * Official actions as A02's history table, newest first: an ink rule on top, a
 * header row, then No. (muted), Date (tabular), Where and Action in Inter 14,
 * each row ruled in filing gray. Wording is exactly as recorded. Phones stack
 * each row: number and date over place and action.
 */
export function ActivityTimeline({ actions, start = 0, total }: { actions: Action[]; start?: number; total?: number }) {
  const count = total ?? actions.length + start;
  return (
    <table className="w-full table-fixed border-t border-ink text-body">
      <thead className="max-sm:sr-only">
        <tr className="border-b border-ink text-left">
          <th scope="col" className="type-label w-14 py-2 pr-4 font-medium text-ink-muted">No.</th>
          <th scope="col" className="type-label w-32 py-2 pr-4 font-medium text-ink-muted">Date</th>
          <th scope="col" className="type-label w-24 py-2 pr-4 font-medium text-ink-muted">Where</th>
          <th scope="col" className="type-label py-2 font-medium text-ink-muted">Action</th>
        </tr>
      </thead>
      <tbody>
        {actions.map((a, i) => (
          <tr key={a.sequence} className="grid grid-cols-[3.5rem_1fr] border-b border-rule py-2.5 align-baseline sm:table-row sm:py-0">
            <td className="meta text-ink-muted sm:py-2.5 sm:pr-4">{String(count - start - i).padStart(3, "0")}</td>
            <td className="meta sm:py-2.5 sm:pr-4">{formatDate(a.action_date)}</td>
            <td className="col-start-2 text-ink-muted sm:py-2.5 sm:pr-4">{ACTOR_LABELS[a.actor] ?? ""}</td>
            <td className="col-start-2 min-w-0 [overflow-wrap:anywhere] sm:py-2.5">
              <ActionText description={a.description} />
              {a.comment && <span className="meta text-ink-muted">{"\u00a0—\u00a0"}{a.comment.length <= 30 ? a.comment.replace(/ /g, "\u00a0") : keepLastWordsTogether(a.comment)}</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
