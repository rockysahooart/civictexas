import { statusLabel, statusTone, type StatusTone } from "@/lib/status";
import { cn } from "@/lib/utils";

// Rubber-stamp status. The words always state the status; color is secondary.
// Tones avoid party colors: green for enacted, red for stopped, ink otherwise.
const TONES: Record<StatusTone, string> = {
  enacted: "text-stamp-enacted",
  stopped: "text-stamp-stopped",
  progress: "text-stamp-progress",
  neutral: "text-stamp-neutral",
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
        // The status in words, in its tone, after a small mark (check, cross or ring). No box and no capitals:
        // the words carry it, the color and mark only repeat it.
        "inline-flex max-w-full items-center gap-1.5 font-semibold leading-[1.3] [overflow-wrap:anywhere]",
        size === "lg" ? "text-base" : "text-sm",
        TONES[statusTone(status)],
        className,
      )}
    >
      <StampGlyph tone={statusTone(status)} />
      {statusLabel(status)}
    </span>
  );
}
