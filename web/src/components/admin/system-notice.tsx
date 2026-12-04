import { cn } from "@/lib/utils";

type Tone = "info" | "warning" | "error" | "success";

// Plain notices are a ruled note, not a colored box. Only conditions the reader
// must act on or be warned about (warning, error) carry a tinted slip.
const TONES: Record<Tone, string> = {
  info: "border-t border-ink",
  warning: "border-t-2 border-warning-ink bg-warning px-4 text-warning-ink",
  error: "border-t-2 border-error-ink bg-error px-4 text-error-ink",
  success: "border-t-2 border-success-ink bg-success px-4 text-success-ink",
};

/** Notice for system conditions (outages, staleness, empty results). Never used for legislative facts. */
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
    <div role={role ?? "note"} className={cn("py-3", TONES[tone], className)}>
      <p className="font-medium">{title}</p>
      {children && <div className="measure mt-1 space-y-2 text-sm">{children}</div>}
    </div>
  );
}
