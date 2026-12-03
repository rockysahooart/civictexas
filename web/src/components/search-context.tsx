"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { safeStoredSearch as safeSearch } from "@/lib/search-params";

const KEY = "ct_last_search";

/** Remembers the current index search (this tab only) so a record can link back to it. */
export function RememberSearch() {
  useEffect(() => {
    try {
      window.sessionStorage.setItem(KEY, window.location.search);
    } catch {
      // Storage can be unavailable (private mode); the plain link still works.
    }
  }, []);
  return null;
}

/** "Back to results", restoring the visitor's last search and filters when known. */
export function BackToResults() {
  const [search, setSearch] = useState("");
  useEffect(() => {
    try {
      // Reading browser storage after hydration keeps the server and client markup identical.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSearch(safeSearch(window.sessionStorage.getItem(KEY)));
    } catch {
      /* ignore */
    }
  }, []);
  return (
    <Link href={`/bills${search}`} className="link inline-flex min-h-11 items-center font-semibold">
      <span aria-hidden="true">←&nbsp;</span>
      {search ? "Back to your results" : "All bills"}
    </Link>
  );
}
