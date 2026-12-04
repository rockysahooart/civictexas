// Shared shapes for explanations layered on top of official records.
// Reviewed summaries (summarization/ pipeline) answer "What does it mean?" and
// "How could it affect you?". On bill pages they read as editorial content with
// one short attribution line; how they are made, checked and reviewed, and their
// limits, are described once on the Sources & Transparency page (#summaries).
// Nothing here is rendered unless a reviewed record exists in the database.

export type Citation = { section: string; quote: string };

export type Provenance = {
  /** Published only after review, so set for every summary the public sees. */
  reviewedAt: Date | null;
  /** The official version the summary was written from, e.g. "Introduced". */
  versionDescription: string;
};

/** Where the full disclosure lives. */
export const SUMMARY_METHOD_HREF = "/transparency#summaries";
