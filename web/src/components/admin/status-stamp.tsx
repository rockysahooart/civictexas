import { statusLabel, statusTone, type StatusTone } from "@/lib/status";
import { cn } from "@/lib/utils";

// Rubber-stamp status. The words always state the status; color is secondary.
// Tones avoid party colors: green for enacted, red for stopped, ink otherwise.
const TONES: Record<StatusTone, string> = {
  enacted: "border-stamp-enacted text-stamp-enacted",
  stopped: "border-stamp-stopped text-stamp-stopped",
  progress: "border-stamp-progress text-stamp-progress",
  neutral: "border-stamp-neutral text-stamp-neutral",
};

export function StatusStamp({ status, size = "sm", className }: { status: string; size?: "sm" | "lg"; className?: string }) {
  return (
    <span
      className={cn(
        // Figma Stamp (17:2355): 1.5px rule in the tone, mono semibold uppercase, 0.1em tracking.
        "inline-block max-w-full border-[1.5px] font-meta leading-[1.3] font-semibold tracking-[0.1em] uppercase [overflow-wrap:anywhere]",
        size === "lg" ? "border-2 px-3 py-1.5 text-sm" : "py-[3px] pr-2 pl-[7px] text-xs",
        TONES[statusTone(status)],
        className,
      )}
    >
      {statusLabel(status)}
    </span>
  );
}
