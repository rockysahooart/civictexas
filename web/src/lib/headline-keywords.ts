// Cobalt keywords in a bill page's headline (docs/design-system.md, "Keywords in the bill headline"): up to two words
// that say what the bill is about, set in cobalt so a reader scanning the page catches its subject. The owner approved
// this as the second exception to cobalt being for the interface only (Dec 9, 2026), on the bill page's h1 alone.
//
// The words are reviewed, not inferred: headline-keywords.json holds, for each bill, the headline the words were
// chosen against and the words themselves. If the headline has changed since (a new summary was approved), nothing is
// marked until the entry is reviewed again (`node scripts/headline-keywords.mjs check` lists those bills).
import reviewed from "./headline-keywords.json";

export const MAX_KEYWORDS = 2;

/** Words too general to say what a bill is about; never marked (headline-keywords.test.ts enforces this). */
export const GENERIC_WORDS = new Set(
  (
    "bill bills would texas state states change changes changed changing rule rules law laws new certain some " +
    "require requires let lets allow allows make makes give gives set sets create creates add adds provide provides " +
    "people person program programs proposed amendment amendments resolution constitution constitutional this these " +
    "that government local public office agency department commission board county counties city cities code " +
    "section chapter act system process report study information requirement requirements use other more also " +
    "the of for to and with who how a an in on or by at from"
  ).split(" "),
);

type Entry = { headline: string; keywords: string[] };
export const REVIEWED: Record<string, Entry> = reviewed;

/** "90R/HB1359": the bill's session and slug, as in its address. */
export function billKey(bill: { session_id: string; bill_type: string; bill_number: number }): string {
  return `${bill.session_id}/${bill.bill_type}${bill.bill_number}`;
}

/** The reviewed keywords for this headline, or none if there is no entry or the headline has changed since review. */
export function headlineKeywords(key: string, headline: string): string[] {
  const entry = REVIEWED[key];
  if (!entry || entry.headline !== headline) return [];
  return entry.keywords.slice(0, MAX_KEYWORDS);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A whole word: not inside a longer word, a number, a contraction or a hyphenated compound. */
export const wholeWord = (word: string) => new RegExp(`(?<![\\p{L}\\p{N}'’-])${escape(word)}(?![\\p{L}\\p{N}'’-])`, "u");

export type Segment = { text: string; keyword: boolean };

/**
 * Split a headline into plain runs and keywords: each keyword's first whole-word occurrence is marked. The text may
 * already carry keepLastWordsTogether's no-break space, which counts as a word boundary and stays in a plain run.
 */
export function markKeywords(text: string, keywords: string[]): Segment[] {
  const hits: { start: number; end: number }[] = [];
  for (const word of keywords.slice(0, MAX_KEYWORDS)) {
    const m = wholeWord(word).exec(text);
    if (m && !hits.some((h) => m.index < h.end && h.start < m.index + word.length)) {
      hits.push({ start: m.index, end: m.index + word.length });
    }
  }
  hits.sort((a, b) => a.start - b.start);
  const out: Segment[] = [];
  let at = 0;
  for (const h of hits) {
    if (h.start > at) out.push({ text: text.slice(at, h.start), keyword: false });
    out.push({ text: text.slice(h.start, h.end), keyword: true });
    at = h.end;
  }
  if (at < text.length || out.length === 0) out.push({ text: text.slice(at), keyword: false });
  return out;
}
