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
        "inline-block border-2 bg-surface font-meta font-semibold uppercase leading-tight tracking-wider outline-1 outline-offset-2 outline-current",
        size === "lg" ? "px-3 py-1.5 text-sm outline" : "px-1.5 py-0.5 text-[0.6875rem]",
        TONES[statusTone(status)],
        className,
      )}
    >
      {statusLabel(status)}
    </span>
  );
}
