"use client";
// A contextual bottom sheet for phones and tablets (docs/design-system.md, "Phones: less scrolling").
//
// Below 1024px a group of controls (filters, what a calendar shows) is one row on the page: a button that says what is
// set ("Filter and sort (2 active)"). It opens the controls in a sheet over the bottom of the screen, a modal <dialog>:
// focus moves into it and back to the button when it closes, Escape and a tap on the dimmed page close it, the page
// behind it doesn't scroll, and "Done" closes it. The controls keep working while it is open, so a sheet never pushes
// the results down the page and closing it shows them where they were.
//
// From 1024px the same controls sit in the page as before: a disclosure (`wide="details"`) or in the open
// (`wide="plain"`). Without script they sit in the page at every width. With script, before it runs, phones already
// show the button in place of the controls, so nothing moves when the page becomes interactive.
import { useId, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

/** Phones and tablets: below the desktop layout. Keep in step with `.sheet-host` in globals.css. */
export const NARROW = "(max-width: 63.999rem)";

const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(NARROW);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

/** Whether the screen is phone or tablet width; null while the server's HTML is being hydrated. */
export function useNarrow(): boolean | null {
  return useSyncExternalStore<boolean | null>(subscribe, () => window.matchMedia(NARROW).matches, () => null);
}

export function SheetDisclosure({
  trigger,
  title,
  children,
  wide = "details",
  open: openWide = false,
  className,
  triggerClassName,
  bodyClassName,
  detailsClassName,
  closeLabel = "Done",
  testId,
}: {
  /** What the row says, closed: what is set. The same words are the desktop disclosure's summary. */
  trigger: React.ReactNode;
  /** The sheet's heading. */
  title: string;
  children: React.ReactNode;
  /** From 1024px: a disclosure with `trigger` as its summary, or the controls in the open. */
  wide?: "details" | "plain";
  /** The desktop disclosure starts open. Never opens the sheet. */
  open?: boolean;
  className?: string;
  /** The row's look, shared by the desktop summary and the phone button. */
  triggerClassName?: string;
  bodyClassName?: string;
  /** The sheet's closing button: "Done" where its controls act at once, "Close" where they have their own Apply. */
  closeLabel?: string;
  /** The no-script and desktop disclosure's own class, such as "disclosure more". */
  detailsClassName?: string;
  testId?: string;
}) {
  const narrow = useNarrow();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const titleId = useId();

  // Leaving the phone layout with the sheet open closes it: its controls go back into the page.
  if (!narrow && open) setOpen(false);

  const show = () => {
    const d = dialog.current;
    if (!d || d.open) return;
    d.showModal();
    setOpen(true);
  };
  const close = () => dialog.current?.close();

  return (
    <div className={cn("sheet-host", className)} data-wide={wide} data-testid={testId}>
      <button
        type="button"
        className={cn("sheet-trigger", triggerClassName)}
        aria-haspopup="dialog"
        aria-expanded={narrow ? open : undefined}
        onClick={show}
        tabIndex={narrow ? undefined : -1}
      >
        {trigger}
      </button>
      {narrow ? (
        <dialog
          ref={dialog}
          className="sheet"
          aria-labelledby={titleId}
          onClose={() => setOpen(false)}
          // A tap on the dimmed page, outside the sheet's box, closes it; so does following a link in it to a place on
          // this page, which the page then scrolls to.
          onClick={(e) => {
            const link = (e.target as Element).closest?.("a[href^='#']");
            if (e.target === e.currentTarget || link) close();
          }}
        >
          <div className="sheet__head">
            <h2 id={titleId} className="sheet__title">
              {title}
            </h2>
            <button type="button" className="button button-secondary sheet__done" onClick={close}>
              {closeLabel}
            </button>
          </div>
          <div className={cn("sheet__body", bodyClassName)}>{children}</div>
        </dialog>
      ) : wide === "details" ? (
        <details open={openWide || undefined} className={cn("group sheet-inline", detailsClassName)}>
          <summary className={triggerClassName}>{trigger}</summary>
          <div className={bodyClassName}>{children}</div>
        </details>
      ) : (
        <div className={cn("sheet-inline", bodyClassName)}>{children}</div>
      )}
    </div>
  );
}
