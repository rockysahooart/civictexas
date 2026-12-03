"use client";

import { ErrorState } from "@/components/error-state";

export default function BillsError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorState reset={reset} digest={error.digest} />;
}
