import { BILL_STEPS } from "@/lib/status";
import { cn } from "@/lib/utils";

/**
 * Where a bill stands in the legislative process, set as Figma's numbered stage
 * list (72:8934 "Current status"): a mono number, the stage, and its state in
 * words, with a hairline between stages. Not interactive. The state is always
 * written ("reached", "current stage", "stopped here", "not reached"); weight
 * marks the current stage and color is never the only signal.
 *
 * Bills that died without a known stage (step 0) get no list; the standing
 * label above says what happened. The caption says progression is not
 * guaranteed.
 */
export function StageTimeline({
  step,
  stopped,
  enacted,
}: {
  /** 1-based index into BILL_STEPS from billStepIndex(). */
  step: number;
  stopped: boolean;
  enacted: boolean;
}) {
  const current = BILL_STEPS[step - 1];
  return (
    <figure className="space-y-3">
      <p className="sr-only">
        {enacted
          ? `Completed all ${BILL_STEPS.length} stages.`
          : `Current stage: ${current.label}, stage ${step} of ${BILL_STEPS.length}${stopped ? ", where it stopped" : ""}.`}
      </p>
      <ol aria-label="Legislative stages" className="divide-y divide-rule">
        {BILL_STEPS.map((s, i) => {
          const pos = i + 1;
          const reached = pos <= step;
          const isCurrent = pos === step && !enacted;
          const state = isCurrent ? (stopped ? "stopped here" : "current stage") : reached ? "reached" : "not reached";
          return (
            <li key={s.key} className="flex flex-wrap items-baseline gap-x-2 py-2.5 first:pt-0 last:pb-0">
              <span className="meta text-ink-muted">{String(pos).padStart(2, "0")}</span>
              <span className={cn("text-sm", reached ? "text-ink" : "text-ink-muted", isCurrent && "font-semibold")}>
                {s.label}
              </span>
              <span className={cn("meta", isCurrent && stopped ? "text-stamp-stopped" : "text-ink-muted")}>({state})</span>
            </li>
          );
        })}
      </ol>
      <figcaption className="text-xs leading-[1.45] text-ink-muted">
        Bills can stall, be sent back or die at any stage; most never reach the
        end.
      </figcaption>
    </figure>
  );
}
