"use client";

import { useSyncExternalStore } from "react";

function subscribe(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

/** Announces when the device goes offline. Real browser state, not a guess. */
export function ConnectionNotice() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <div role="status" className="border-b border-warning-ink bg-warning px-4 py-2 text-body text-warning-ink">
      <strong>You appear to be offline.</strong> Pages you already opened stay readable. Reconnect to load new records or
      send a report.
    </div>
  );
}
