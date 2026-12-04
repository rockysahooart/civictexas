import { BILL_STEPS } from "@/lib/status";
import { cn } from "@/lib/utils";

/**
 * Where a bill stands in the legislative process, as a typeset information
 * graphic rather than a stepper: a thin line with milestone dots and labels
 * underneath. It is not interactive (no hover, no pointer, no boxes).
 *
 * - Reached milestones: solid dot; the line between two reached milestones is ink.
 * - Future milestones: hollow dot; muted line.
 * - Current milestone of a bill still moving: solid dot with a slow pulse
 *   (none when the user prefers reduced motion).
 * - Stopped (vetoed): solid dot in the stopped tone, no pulse, "Stopped here".
 * - Enacted: every milestone reached, no pulse.
 *
 * Bills that died without a known stage (step 0) get no graphic; the standing
 * label above says what happened. The caption below says progression is not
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
  const state = enacted ? "completed" : stopped ? "stopped" : "current";
  return (
    <figure className="space-y-3">
      <p className="sr-only">
        {enacted
          ? `Completed all ${BILL_STEPS.length} stages.`
          : `Current stage: ${current.label}, stage ${step} of ${BILL_STEPS.length}${stopped ? ", where it stopped" : ""}.`}
      </p>
      <ol aria-label="Legislative stages" className="grid grid-cols-4">
        {BILL_STEPS.map((s, i) => {
          const pos = i + 1;
          const reached = pos <= step;
          const isCurrent = pos === step;
          const nextReached = pos + 1 <= step;
          const last = pos === BILL_STEPS.length;
          return (
            <li key={s.key} className="relative min-w-0 pr-3 pt-6">
              {!last && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-[0.4375rem] right-0 left-2.5 h-px",
                    nextReached ? "bg-ink" : "bg-rule",
                  )}
                />
              )}
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-0 left-0 size-[0.9375rem] rounded-full border-2",
                  !reached && "border-control bg-paper",
                  reached && !(isCurrent && stopped) && "border-ink bg-ink",
                  isCurrent && stopped && "border-stamp-stopped bg-stamp-stopped",
                  isCurrent && state === "current" && "stage-pulse",
                )}
              />
              <span
                className={cn(
                  "block text-sm leading-snug text-pretty [overflow-wrap:break-word]",
                  reached ? "text-ink" : "text-ink-muted",
                  isCurrent && !enacted && "font-medium",
                )}
              >
                {s.label}
              </span>
              {isCurrent && !enacted && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 block text-xs leading-snug",
                    stopped ? "text-stamp-stopped" : "text-ink-muted",
                  )}
                >
                  {stopped ? "Stopped here" : "Current stage"}
                </span>
              )}
              <span className="sr-only">
                {isCurrent
                  ? enacted
                    ? " (reached)"
                    : stopped
                      ? " (stopped here)"
                      : " (current stage)"
                  : reached
                    ? " (reached)"
                    : " (not reached)"}
              </span>
            </li>
          );
        })}
      </ol>
      <figcaption className="text-xs text-ink-muted">
        Bills can stall, be sent back or die at any stage; most never reach the
        end.
      </figcaption>
    </figure>
  );
}
