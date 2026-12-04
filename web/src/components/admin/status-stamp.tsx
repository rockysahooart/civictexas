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
        "inline-block border bg-surface font-meta font-medium uppercase leading-tight tracking-[0.04em] max-w-full [overflow-wrap:anywhere]",
        size === "lg" ? "border-2 px-3 py-1.5 text-sm" : "px-1.5 py-0.5 text-xs",
        TONES[statusTone(status)],
        className,
      )}
    >
      {statusLabel(status)}
    </span>
  );
}
