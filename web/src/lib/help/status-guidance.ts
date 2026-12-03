// Plain-language guidance derived only from verified status and official
// actions. Pure functions: no predictions, no inference beyond the record.
import { billStepIndex, statusLabel } from "@/lib/status";

/** Where a measure stands in law. Never claims a law is in effect. */
export type LegalStanding =
  | "proposed" // filed or moving; not law
  | "passed_legislature" // passed both chambers; awaiting Governor or agreement; not law
  | "enacted" // signed or became law without signature
  | "not_enacted" // vetoed or died
  | "awaiting_voters" // joint resolution filed with the Secretary of State
  | "resolution_adopted" // simple/concurrent resolution: never becomes law
  | "unknown";

export const STANDING_LABELS: Record<LegalStanding, string> = {
  proposed: "Proposed — not law",
  passed_legislature: "Passed the Legislature — not law yet",
  enacted: "Enacted — became law",
  not_enacted: "Did not become law",
  awaiting_voters: "Proposed constitutional amendment — needs voter approval",
  resolution_adopted: "Resolution adopted — not a law",
  unknown: "Status not determined",
};

export function isJointResolution(billType: string): boolean {
  return billType === "HJR" || billType === "SJR";
}

export function isSimpleOrConcurrentResolution(billType: string): boolean {
  return ["HR", "SR", "HCR", "SCR"].includes(billType);
}

export function legalStanding(status: string, billType: string): LegalStanding {
  switch (status) {
    case "signed":
    case "became_law_without_signature":
      return "enacted";
    case "vetoed":
    case "not_passed_session_ended":
      return "not_enacted";
    case "filed_with_secretary_of_state":
      return "awaiting_voters";
    case "adopted":
      return "resolution_adopted";
    case "passed_both_chambers":
      return isSimpleOrConcurrentResolution(billType) ? "resolution_adopted" : "passed_legislature";
    case "sent_to_governor":
    case "amendments_pending":
      return "passed_legislature";
    case "unknown":
      return "unknown";
    default:
      return "proposed";
  }
}

export type EffectiveDateInfo =
  | { kind: "stated"; text: string; actionDate: string | null } // e.g. "Effective on 9/1/25"
  | { kind: "immediate"; text: string; actionDate: string | null }
  | { kind: "see_remarks"; text: string; actionDate: string | null } // varies or conditional
  | { kind: "not_recorded" } // enacted, but no effective-date action in the history
  | { kind: "not_applicable" }; // not enacted

type ActionLike = { description: string; action_date: string | null };

/** Effective date as recorded in the official history. Never computed. */
export function effectiveDateInfo(standing: LegalStanding, actions: ActionLike[]): EffectiveDateInfo {
  if (standing !== "enacted") return { kind: "not_applicable" };
  const action = [...actions].reverse().find((a) => /effective/i.test(a.description));
  if (!action) return { kind: "not_recorded" };
  const text = action.description.trim();
  if (/see remarks/i.test(text)) return { kind: "see_remarks", text, actionDate: action.action_date };
  if (/immediately/i.test(text)) return { kind: "immediate", text, actionDate: action.action_date };
  return { kind: "stated", text, actionDate: action.action_date };
}

export function effectiveDateExplanation(info: EffectiveDateInfo): string | null {
  switch (info.kind) {
    case "stated":
      return `The official history records: "${info.text}". Parts of a law can take effect on different dates; the bill's final sections are authoritative.`;
    case "immediate":
      return `The official history records: "${info.text}". Immediate effect requires a two-thirds vote of all members of each chamber; the history records that it took effect immediately.`;
    case "see_remarks":
      return `The official history says "${info.text}". This usually means the date varies by section or depends on a condition. Read the bill's final sections in the Enrolled version for the exact dates.`;
    case "not_recorded":
      return "The official history doesn't record an effective date yet. Check the bill's final sections in the Enrolled version.";
    case "not_applicable":
      return null;
  }
}

/** Help entry that explains an official action, if one applies. */
export function actionHelpId(description: string): string | null {
  const d = description.toLowerCase();
  if (d.startsWith("filed") || d.includes("prefiled")) return "term.filed";
  if (d.includes("referred to")) return "term.referred";
  if (d.includes("committee substitute")) return "term.committee-substitute";
  if (d.includes("amendment")) return "term.amendment";
  if (d.includes("record vote")) return "term.record-vote";
  if (d.includes("engross")) return "term.engrossed";
  if (d.includes("enroll")) return "term.enrolled";
  if (d.includes("veto")) return "term.vetoed";
  if (d.includes("effective")) return "term.effective-date";
  if (d.includes("passed") || d.includes("adopted")) return "term.passed";
  return null;
}

export type StatusGuidance = {
  standing: LegalStanding;
  standingLabel: string;
  stage: string;
  stageExplanation: string;
  /** Things the record doesn't show yet. Each is a fact about our data, not a prediction. */
  missing: string[];
};

export function statusGuidance(input: {
  status: string;
  billType: string;
  hasText: boolean;
  hasFiscalNote: boolean;
  hasRecordVotes: boolean;
  stale: boolean;
}): StatusGuidance {
  const standing = legalStanding(input.status, input.billType);
  const step = billStepIndex(input.status);
  const stage = statusLabel(input.status);
  let stageExplanation: string;
  if (isSimpleOrConcurrentResolution(input.billType)) {
    stageExplanation = "Resolutions express the views of the Legislature or a chamber. They do not create law.";
  } else if (isJointResolution(input.billType) && standing === "awaiting_voters") {
    stageExplanation =
      "Both chambers adopted this proposed constitutional amendment by a two-thirds vote. It takes effect only if Texas voters approve it at an election.";
  } else if (standing === "enacted") {
    stageExplanation = "This bill finished the legislative process. Whether it is in effect depends on its effective date.";
  } else if (standing === "not_enacted") {
    stageExplanation =
      input.status === "vetoed"
        ? "The Governor vetoed this bill, so it did not become law."
        : "The session ended before this measure finished the process, so it did not become law. A similar bill can be filed in a later session.";
  } else if (standing === "passed_legislature") {
    stageExplanation =
      input.status === "amendments_pending"
        ? "Each chamber passed a different version. Both must agree on the same text, by concurring or through a conference committee, before it can go to the Governor."
        : "The Legislature passed this bill. It becomes law only after the Governor signs it or lets it become law without a signature.";
  } else if (step === 1) {
    stageExplanation = "The bill is in the chamber where it was filed. Most bills are considered in committee before any floor vote.";
  } else if (step === 2) {
    stageExplanation = "The bill passed the chamber where it was filed and is now in the other chamber.";
  } else {
    stageExplanation = "We couldn't place this measure in the process from the official history. Check the official record.";
  }

  const missing: string[] = [];
  if (!input.hasText) missing.push("We haven't stored the bill text yet; the official links still work.");
  if (!input.hasFiscalNote && !isSimpleOrConcurrentResolution(input.billType))
    missing.push("No fiscal note has been published for this measure.");
  if (input.hasRecordVotes) missing.push("How each member voted on this bill isn't shown yet; the House and Senate Journals are the official record.");
  if (input.stale) missing.push("This record hasn't been checked against the official source recently.");

  return { standing, standingLabel: STANDING_LABELS[standing], stage, stageExplanation, missing };
}
