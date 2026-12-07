import { cn } from "@/lib/utils";

type Tone = "info" | "warning" | "error" | "success";

// A notice about the site itself (an outage, stale data, an empty result), never about a bill. Information notices
// are plain text under a short title; warnings and errors are outlined in their tone so they stand apart. The title
// says what happened, so the tone is never the only signal.
const TONES: Record<Tone, string> = {
  info: "",
  warning: "border border-kraft bg-help px-[1.125rem] pt-3.5 pb-4",
  error: "border border-accent bg-surface px-[1.125rem] pt-3.5 pb-4",
  success: "border border-green bg-surface px-[1.125rem] pt-3.5 pb-4",
};

/** Notice for system conditions (outages, staleness, empty results). Never used for legislative facts. */
export function SystemNotice({
  tone = "info",
  title,
  kicker,
  children,
  role,
  className,
}: {
  tone?: Tone;
  title: string;
  /** An optional short label above the title. */
  kicker?: string;
  children?: React.ReactNode;
  role?: "alert" | "status" | "note";
  className?: string;
}) {
  return (
    <div role={role ?? "note"} className={cn("measure space-y-1.5", TONES[tone], className)}>
      {kicker && <p className="text-sm text-ink-muted">{kicker}</p>}
      <p className="font-semibold">{title}</p>
      {children && <div className="space-y-2 leading-normal">{children}</div>}
    </div>
  );
}
