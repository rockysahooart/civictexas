"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

const DESKTOP = "(min-width: 64rem)";

/**
 * Master-detail browsing on desktop: a plain click on an index entry shows the
 * record in the preview pane (same page, same scroll) instead of opening it.
 * Each entry's link still points at the full bill page, so mobile, modified
 * clicks (new tab), "open in new window" and no-JavaScript all open the record.
 */
export function PreviewLinks({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <div
      aria-busy={pending || undefined}
      onClickCapture={(event) => {
        if (event.defaultPrevented || event.button !== 0) return;
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
          return;
        if (!window.matchMedia(DESKTOP).matches) return;
        const link = (event.target as Element).closest<HTMLAnchorElement>(
          "a[data-preview-href]",
        );
        if (!link) return;
        event.preventDefault();
        setMessage(`Showing ${link.dataset.previewLabel} in the preview`);
        startTransition(() =>
          router.replace(link.dataset.previewHref!, { scroll: false }),
        );
      }}
    >
      {children}
      <p role="status" className="sr-only">
        {message}
      </p>
    </div>
  );
}
