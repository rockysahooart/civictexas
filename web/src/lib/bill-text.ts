// Turns stored plain text with amendment markers into display segments.
// Markers (set by ingestion/civictexas_ingest/text.py):
//   {+added text+}   [-removed text-]

export type Segment = { kind: "text" | "add" | "del"; text: string };

export function parseAmendmentMarkup(input: string): Segment[] {
  const segments: Segment[] = [];
  const pattern = /\{\+([\s\S]*?)\+\}|\[-([\s\S]*?)-\]/g;
  let last = 0;
  for (const match of input.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) segments.push({ kind: "text", text: input.slice(last, index) });
    if (match[1] !== undefined) segments.push({ kind: "add", text: match[1] });
    else segments.push({ kind: "del", text: match[2] });
    last = index + match[0].length;
  }
  if (last < input.length) segments.push({ kind: "text", text: input.slice(last) });
  return segments;
}

export const MAX_RENDERED_CHARS = 60_000;

export function truncateForDisplay(text: string, max = MAX_RENDERED_CHARS): { text: string; truncated: boolean } {
  if (text.length <= max) return { text, truncated: false };
  // Cut at a line break so a marker is never split mid-line.
  const cut = text.lastIndexOf("\n", max);
  let shown = text.slice(0, cut > 0 ? cut : max);
  // Close any marker left open by the cut.
  const opensAdd = (shown.match(/\{\+/g) ?? []).length - (shown.match(/\+\}/g) ?? []).length;
  const opensDel = (shown.match(/\[-/g) ?? []).length - (shown.match(/-\]/g) ?? []).length;
  if (opensAdd > 0) shown += "+}";
  if (opensDel > 0) shown += "-]";
  return { text: shown, truncated: true };
}

// ---- Section navigation (guided reading) -----------------------------------
// Bills number their parts "SECTION 1.", "SECTION 2.", sometimes "SECTION 1.01."
// inside "ARTICLE 1." headings. These anchors are navigation only; the text is
// never changed.

const SECTION_HEADING = /^[ \t]*(SECTION|ARTICLE)[ \t]+(\d+[A-Z]?(?:\.\d+)?)\./gm;

export type SectionMark = { id: string; label: string };
export type AnchoredSegment = Segment | { kind: "anchor"; id: string; label: string };

function anchorId(kind: string, number: string): string {
  return `${kind === "ARTICLE" ? "art" : "sec"}-${number.replace(/\./g, "-")}`;
}

/** Splits segments at section headings and inserts anchors before them. */
export function withSectionAnchors(segments: Segment[]): { segments: AnchoredSegment[]; sections: SectionMark[] } {
  const out: AnchoredSegment[] = [];
  const sections: SectionMark[] = [];
  const seen = new Set<string>();
  for (const segment of segments) {
    let last = 0;
    for (const match of segment.text.matchAll(SECTION_HEADING)) {
      const id = anchorId(match[1], match[2]);
      if (seen.has(id)) continue;
      seen.add(id);
      const index = match.index ?? 0;
      if (index > last) out.push({ kind: segment.kind, text: segment.text.slice(last, index) });
      const label = `${match[1] === "ARTICLE" ? "Article" : "Section"} ${match[2]}`;
      out.push({ kind: "anchor", id, label });
      sections.push({ id, label });
      last = index;
    }
    if (last < segment.text.length) out.push({ kind: segment.kind, text: segment.text.slice(last) });
  }
  return { segments: out, sections };
}
