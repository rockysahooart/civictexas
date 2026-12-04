import { cn } from "@/lib/utils";

/** Small sans label for a field or group: sentence case, medium weight, muted. */
export function FilingLabel({ children, className, as: As = "p" }: { children: React.ReactNode; className?: string; as?: "p" | "span" | "dt" }) {
  return <As className={cn("filing-label text-ink-muted", className)}>{children}</As>;
}
