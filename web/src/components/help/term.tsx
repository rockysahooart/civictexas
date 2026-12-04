"use client";

import { useId, useState } from "react";
import { helpEntry, helpKind, helpKindLabel } from "@/lib/help/registry";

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
        {/* The same slip as a Help Mode note, opened below the term (Figma: dotted underline; the definition opens below). */}
        <span
          id={defId}
          role="note"
          hidden={!open}
          data-kind={helpKind(entry.id)}
          className="help-note my-2 block text-left font-sans font-normal normal-case tracking-normal [word-spacing:normal]"
        >
          <span className="help-note__kicker block">{helpKindLabel(helpKind(entry.id), entry.id)}</span>
          <span className="help-note__title block">{entry.term}</span>
          <span className="mt-1 block">{entry.short}</span>
          {!entry.source.url.startsWith("/") && (
            <span className="help-note__source block">
              <a href={entry.source.url} className="link">
                {entry.source.label}
              </a>
            </span>
          )}
        </span>
      </span>
    </>
  );
}
