"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { SystemNotice } from "@/components/admin/system-notice";
import { HelpNote } from "@/components/help/help-note";
import { BRAND, OFFICIAL_SITE } from "@/config/brand";

/** Shared error boundary view: says what happened, what still works, and offers a real retry. */
export function ErrorState({ reset, digest }: { reset: () => void; digest?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = `This page couldn't be loaded · ${BRAND.name}`;
    heading.current?.focus();
  }, []);
  return (
    <div className="space-y-4">
      <h1 ref={heading} tabIndex={-1} className="text-2xl sm:text-3xl">
        This page couldn&apos;t be loaded
      </h1>
      <SystemNotice tone="error" role="alert" title="Something went wrong on our side">
        <p>
          The official records are not affected, and other pages on this site may still work. Try again, or look up the
          bill on{" "}
          <a href={OFFICIAL_SITE.url} className="link">
            {OFFICIAL_SITE.name}
          </a>
          .
        </p>
        {digest && <p className="meta">If you report this, include reference {digest}.</p>}
      </SystemNotice>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => reset()} className="button">
          Try again
        </button>
        <Link href="/bills" className="button button-secondary">
          Go to the bill index
        </Link>
      </div>
      <HelpNote id="system.error" />
    </div>
  );
}
