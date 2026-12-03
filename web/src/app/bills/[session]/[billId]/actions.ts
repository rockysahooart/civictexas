"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { asPublic } from "@/lib/db";

export type ReportOutcome = "ok" | "invalid" | "rate_limited" | "failed" | "network";
export type ReportState = { ok: boolean; kind: ReportOutcome; message: string } | null;

const REASONS = ["inaccurate", "misleading", "missing_information", "biased", "other"] as const;
const TARGETS = ["ai_summary", "bill_data"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Daily-rotating hash of the client IP: lets the database rate-limit without storing IPs. */
async function submitterHash(): Promise<string> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  const day = new Date().toISOString().slice(0, 10);
  return createHash("sha256").update(`${day}:${ip}`).digest("hex").slice(0, 32);
}

/** Anyone can report a problem without an account. Limits are enforced in the database. */
export async function submitReport(_prev: ReportState, form: FormData): Promise<ReportState> {
  const targetType = String(form.get("target_type") ?? "");
  const targetId = String(form.get("target_id") ?? "");
  const reason = String(form.get("reason") ?? "");
  const details = String(form.get("details") ?? "").trim().slice(0, 2000);
  if (String(form.get("website") ?? "")) return { ok: true, kind: "ok", message: "Thank you. Your report was received." }; // spam trap

  if (!(TARGETS as readonly string[]).includes(targetType) || !UUID.test(targetId)) {
    return { ok: false, kind: "invalid", message: "This report could not be linked to a record. Please reload the page and try again." };
  }
  if (!(REASONS as readonly string[]).includes(reason)) {
    return { ok: false, kind: "invalid", message: "Please choose what kind of problem you found." };
  }
  if (details.length < 10) {
    return { ok: false, kind: "invalid", message: "Please describe the problem in a sentence or two so we can check it." };
  }
  try {
    const hash = await submitterHash();
    const [{ result }] = await asPublic(
      (tx) => tx<{ result: string }[]>`
        select public.submit_content_report(${targetType}, ${targetId}, ${reason}, ${details}, ${hash}) as result`,
    );
    if (result === "rate_limited") {
      return { ok: false, kind: "rate_limited", message: "Too many reports have been sent recently. Please try again in an hour." };
    }
    if (result !== "ok") {
      return { ok: false, kind: "invalid", message: "This report could not be accepted. Please reload the page and try again." };
    }
    return { ok: true, kind: "ok", message: "Thank you. Your report was received and will be reviewed." };
  } catch {
    return { ok: false, kind: "failed", message: "Your report could not be saved. Please try again later." };
  }
}
