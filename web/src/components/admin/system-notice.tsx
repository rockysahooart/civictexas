import { cn } from "@/lib/utils";

type Tone = "info" | "warning" | "error" | "success";

// A02 Notice (Public Records Office): a card-stock slip outlined 1px in its tone,
// a mono kicker in the tone, an optional Inter Medium 16 title, 14px body.
// Full outline only: no rules, bars or strips (design rule: no accents).
const TONES: Record<Tone, { box: string; kicker: string; label: string }> = {
  info: { box: "border-kraft bg-surface", kicker: "text-kraft", label: "Notice" },
  warning: { box: "border-kraft bg-help", kicker: "text-warning-ink", label: "Attention" },
  error: { box: "border-accent bg-surface", kicker: "text-accent", label: "Unavailable" },
  success: { box: "border-green bg-surface", kicker: "text-green", label: "Confirmed" },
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
  /** The mono label above the title; defaults to the tone's name. */
  kicker?: string;
  children?: React.ReactNode;
  role?: "alert" | "status" | "note";
  className?: string;
}) {
  const t = TONES[tone];
  return (
    <div role={role ?? "note"} className={cn("space-y-1.5 border px-[1.125rem] pt-3.5 pb-4", t.box, className)}>
      <p className={cn("type-label", t.kicker)}>{kicker ?? t.label}</p>
      <p className="type-record">{title}</p>
      {children && <div className="measure space-y-2 text-sm leading-normal">{children}</div>}
    </div>
  );
}
