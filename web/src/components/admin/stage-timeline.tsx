import { BILL_STEPS } from "@/lib/status";
import { cn } from "@/lib/utils";

/**
 * Where a bill stands in the legislative process, set as A02's stage checkboxes
 * (Case record sheet): a 14px box outlined in ink, crossed once the stage is
 * reached, the stage in Courier Prime 14, 16px between stages. Not interactive.
 * The state is also written beside the current stage ("current stage", "stopped
 * here") and in full for screen readers; the mark, not color, carries it.
 *
 * Bills that died without a known stage (step 0) get no list; the standing
 * label says what happened. The caption says progression is not guaranteed.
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
    <figure className="space-y-2">
      <p className="sr-only">
        {enacted
          ? `Completed all ${BILL_STEPS.length} stages.`
          : `Current stage: ${current.label}, stage ${step} of ${BILL_STEPS.length}${stopped ? ", where it stopped" : ""}.`}
      </p>
      <ol aria-label="Legislative stages" className="flex flex-wrap gap-x-4 gap-y-1.5">
        {BILL_STEPS.map((s, i) => {
          const pos = i + 1;
          const reached = pos <= step;
          const isCurrent = pos === step && !enacted;
          const state = isCurrent ? (stopped ? "stopped here" : "current stage") : reached ? "reached" : "not reached";
          return (
            <li key={s.key} className="inline-flex items-center gap-1.5 font-typewriter text-sm leading-[1.55]">
              <svg aria-hidden="true" viewBox="0 0 14 14" className="size-3.5 shrink-0" fill="none" stroke="currentColor">
                <rect x="0.5" y="0.5" width="13" height="13" />
                {reached && <path d="M3.5 3.5l7 7M10.5 3.5l-7 7" strokeWidth="1.5" />}
              </svg>
              <span className={cn(reached ? "text-ink" : "text-ink-muted", isCurrent && "font-bold")}>{s.label}</span>
              {isCurrent ? (
                <span className={cn("text-xs", stopped ? "text-stamp-stopped" : "text-ink-muted")}>({state})</span>
              ) : (
                <span className="sr-only">({state})</span>
              )}
            </li>
          );
        })}
      </ol>
      <figcaption className="text-xs leading-[1.45] text-ink-muted">
        Bills can stall, be sent back or die at any stage; most never reach the end.
      </figcaption>
    </figure>
  );
}
