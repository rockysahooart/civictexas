"use client";

import { useActionState } from "react";
import { SystemNotice } from "@/components/admin/system-notice";
import { OFFICIAL_SITE } from "@/config/brand";
import { submitReport, type ReportState } from "./actions";

type FormState = (NonNullable<ReportState> & { fields?: { reason: string; details: string } }) | null;

/**
 * Wraps the server action so a dropped connection becomes a message, not a
 * crash, and keeps what the visitor typed when sending fails (React resets
 * forms after an action; the kept values become the new defaults).
 */
async function submitWithNetworkGuard(_prev: FormState, form: FormData): Promise<FormState> {
  const fields = { reason: String(form.get("reason") ?? ""), details: String(form.get("details") ?? "") };
  let result: ReportState;
  try {
    result = await submitReport(null, form);
  } catch {
    result = {
      ok: false,
      kind: "network",
      message: "Your report couldn't be sent because the connection failed.",
    };
  }
  return result && !result.ok ? { ...result, fields } : result;
}

const RECOVERY: Record<string, string> = {
  invalid: "Fix the item above and send again. Your text is kept.",
  rate_limited: "Reports are limited to a few per hour to prevent abuse. Your text is kept; send it again later.",
  failed: "This is a problem on our side. Your text is kept; try again in a few minutes.",
  network: "Nothing was sent. Your text is kept; check your connection and send again. Pages you already opened still work.",
};

export function ReportForm({ targetType, targetId }: { targetType: "ai_summary" | "bill_data"; targetId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitWithNetworkGuard, null);
  const id = `report-${targetType}`;
  return (
    <details className="border border-control bg-surface">
      <summary className="flex min-h-11 items-center px-3 font-semibold">Report a problem with this information</summary>
      <form action={action} className="space-y-3 border-t border-rule p-3" aria-describedby={`${id}-help`}>
        <p id={`${id}-help`} className="text-sm text-ink-muted">
          No account needed. Reports go to a review queue; we don&apos;t store your IP address. For the official record, see{" "}
          <a href={OFFICIAL_SITE.url} className="link">
            {OFFICIAL_SITE.name}
          </a>
          .
        </p>
        <input type="hidden" name="target_type" value={targetType} />
        <input type="hidden" name="target_id" value={targetId} />
        <div className="hidden" aria-hidden="true">
          <label htmlFor={`${id}-website`}>Leave this empty</label>
          <input id={`${id}-website`} name="website" tabIndex={-1} autoComplete="off" />
        </div>
        <div>
          <label htmlFor={`${id}-reason`} className="filing-label mb-1 block text-ink">
            What kind of problem?
          </label>
          <select
            key={`reason-${state?.fields?.reason ?? ""}`}
            id={`${id}-reason`}
            name="reason"
            required
            defaultValue={state?.fields?.reason ?? ""}
            className="control max-w-sm"
          >
            <option value="" disabled>
              Choose one
            </option>
            <option value="inaccurate">Inaccurate</option>
            <option value="missing_information">Missing information</option>
            <option value="misleading">Misleading</option>
            <option value="biased">Not neutral</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-details`} className="filing-label mb-1 block text-ink">
            Details
          </label>
          <textarea
            key={`details-${state?.fields ? "kept" : "new"}`}
            id={`${id}-details`}
            name="details"
            defaultValue={state?.fields?.details ?? ""}
            required
            minLength={10}
            maxLength={2000}
            rows={4}
            aria-describedby={`${id}-hint`}
            className="control font-document"
          />
          <p id={`${id}-hint`} className="mt-1 text-xs text-ink-muted">
            At least 10 characters. Please don&apos;t include personal information.
          </p>
        </div>
        <button type="submit" disabled={pending} className="button">
          {pending ? "Sending…" : "Send report"}
        </button>
        <div aria-live="polite">
          {state && (
            <SystemNotice
              tone={state.ok ? "success" : state.kind === "rate_limited" ? "warning" : "error"}
              role={state.ok ? "status" : "alert"}
              title={state.message}
            >
              {!state.ok && RECOVERY[state.kind] && <p>{RECOVERY[state.kind]}</p>}
            </SystemNotice>
          )}
        </div>
      </form>
    </details>
  );
}
