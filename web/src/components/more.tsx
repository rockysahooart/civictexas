import { cn } from "@/lib/utils";

/**
 * The one progressive-disclosure pattern for secondary material (docs/design-system.md, "Information density"):
 * the essentials stay in view, and the rest is one deliberate step away, as a continuation of what is shown.
 *
 * - Closed, a quiet text toggle sits where the visible text ends ("Read more", "Show 7 more groups").
 * - Open, the rest follows in place and the toggle moves to its end ("Show less"), so nothing jumps.
 * - A native <details> (.disclosure, .more in globals.css): it works without script, find-in-page opens it, and a
 *   link to anything inside opens it (OpenOnHash). Never nest one inside another.
 */
export function More({
  label,
  less = "Show less",
  children,
  className,
  id,
  open = false,
}: {
  /** What opening reveals, said plainly: "Read more", "Show 7 more groups", "Official caption". */
  label: React.ReactNode;
  /** The toggle's words once open. */
  less?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
  open?: boolean;
}) {
  return (
    <details id={id} open={open || undefined} className={cn("disclosure more", className)}>
      <summary>
        <span className="more__label">{label}</span>
        <span className="more__less">{less}</span>
      </summary>
      <div className="more__body">{children}</div>
    </details>
  );
}
