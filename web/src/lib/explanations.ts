// Shared shapes for explanations layered on top of official records.
// Reviewed summaries (summarization/ pipeline) answer "What does it mean?" and
// "How could it affect you?". On bill pages they read as editorial content with
// one short attribution line (version, check against the official text, date,
// link). How they are made (including the use of AI), checked and reviewed, and
// their limits, are described only on Sources & Transparency (#summaries).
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
