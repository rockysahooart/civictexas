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

/** Figma's stamp glyph: a check once enacted, a cross when stopped, a ring otherwise. */
function StampGlyph({ tone }: { tone: StatusTone }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 10 10" className="size-[0.625em] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75">
      {tone === "enacted" ? (
        <path d="M1.5 5.25 4 7.75 8.75 2.25" />
      ) : tone === "stopped" ? (
        <path d="M2 2l6 6M8 2 2 8" />
      ) : (
        <circle cx="5" cy="5" r="3.5" />
      )}
    </svg>
  );
}

export function StatusStamp({ status, size = "sm", className }: { status: string; size?: "sm" | "lg"; className?: string }) {
  return (
    <span
      className={cn(
        // Figma Stamp, set in the system face: a 1px rule in the tone; Inter SemiBold
        // 11/1.3 (12 when large), +7%, capitals. Upright: the status is a fact, not a prop.
        "inline-flex max-w-full items-center gap-1.5 border font-semibold leading-[1.3] tracking-[0.07em] uppercase [overflow-wrap:anywhere]",
        size === "lg" ? "px-2.5 py-1 text-xs" : "px-1.5 py-[0.1875rem] text-[0.6875rem]",
        TONES[statusTone(status)],
        className,
      )}
    >
      <StampGlyph tone={statusTone(status)} />
      {statusLabel(status)}
    </span>
  );
}
