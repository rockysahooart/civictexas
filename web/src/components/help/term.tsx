"use client";

import { useId, useState } from "react";
import { helpEntry } from "@/lib/help/registry";

/**
 * An inline legislative term. With Help Mode off it is plain text. With Help
 * Mode on it becomes a button that reveals the registry definition in place
 * (click, tap or keyboard; never hover-only). Escape closes it.
 */
export function Term({ id, children }: { id: string; children: React.ReactNode }) {
  const entry = helpEntry(id);
  const [open, setOpen] = useState(false);
  const defId = useId();
  return (
    <>
      <span className="help-off-only">{children}</span>
      <span className="help-only">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={defId}
          onClick={() => setOpen((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
          className="cursor-help underline decoration-accent decoration-dotted decoration-2 underline-offset-4 [letter-spacing:inherit] [text-transform:inherit]"
        >
          {children}
          <span className="sr-only"> (definition)</span>
        </button>
        <span
          id={defId}
          role="note"
          hidden={!open}
          className="my-1 block max-w-prose border-l-4 border-help-border bg-help px-3 py-2 text-left text-sm font-normal text-ink normal-case tracking-normal"
        >
          <span className="filing-label block text-accent-deep">{entry.term}</span>
          {entry.short}{" "}
          <a href={entry.source.url} className="link meta">
            Source
          </a>
        </span>
      </span>
    </>
  );
}
