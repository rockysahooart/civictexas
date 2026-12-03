import { cn } from "@/lib/utils";

type Tone = "info" | "warning" | "error" | "success";

const TONES: Record<Tone, string> = {
  info: "border-notice-border bg-notice text-ink",
  warning: "border-warning-ink bg-warning text-warning-ink",
  error: "border-error-ink bg-error text-error-ink",
  success: "border-success-ink bg-success text-success-ink",
};
const LABELS: Record<Tone, string> = { info: "Notice", warning: "Attention", error: "Problem", success: "Received" };

/** Administrative notice slip for system conditions. Never used for legislative facts. */
export function SystemNotice({
  tone = "info",
  title,
  children,
  role,
  className,
}: {
  tone?: Tone;
  title: string;
  children?: React.ReactNode;
  role?: "alert" | "status" | "note";
  className?: string;
}) {
  return (
    <div role={role ?? "note"} className={cn("border-l-4 px-4 py-3", TONES[tone], className)}>
      <p className="filing-label">{LABELS[tone]}</p>
      <p className="mt-0.5 font-semibold">{title}</p>
      {children && <div className="mt-1 max-w-prose space-y-2 text-sm">{children}</div>}
    </div>
  );
}
