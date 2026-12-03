import { cn } from "@/lib/utils";

/** Typewritten uppercase label for metadata: "SESSION 89R", "FILE NO.". */
export function FilingLabel({ children, className, as: As = "p" }: { children: React.ReactNode; className?: string; as?: "p" | "span" | "dt" }) {
  return <As className={cn("filing-label text-ink-muted", className)}>{children}</As>;
}
