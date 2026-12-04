// Shared shapes for explanations layered on top of official records.
// Reviewed AI summaries (summarization/ pipeline, Claude via the Anthropic API)
// use them for "What does it mean?" and "How could it affect you?". Section explanations, version comparisons and impact
// explanations will reuse the same frame so provenance, citations and
// uncertainty are always shown the same way. Nothing here is rendered unless a
// reviewed record exists in the database.

export type Citation = { section: string; quote: string };

export type ExplanationKind = "reviewed_summary" | "section_explanation" | "version_comparison" | "impact_explanation";

export const EXPLANATION_LABELS: Record<ExplanationKind, string> = {
  reviewed_summary: "Plain-language summary",
  section_explanation: "Section explanation",
  version_comparison: "Version comparison",
  impact_explanation: "Possible effects",
};

export type Provenance = {
  provider: string;
  model: string;
  generatedAt: Date;
  /** Explanations are published only after a person reviews them. */
  reviewedAt: Date | null;
  /** The official version the explanation was generated from. */
  versionCode: string;
};

export type Explanation = {
  kind: ExplanationKind;
  provenance: Provenance;
  citations: Citation[];
  /** What the explanation can't tell from the text, stated plainly. */
  uncertainties: string[];
};

/** "Anthropic's Claude (claude-opus-5-5)" rather than raw provider and model ids. */
export function modelName(provider: string, model: string): string {
  return provider === "anthropic" ? `Anthropic\u2019s Claude (${model})` : `${provider} ${model}`;
}
