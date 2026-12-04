/**
 * Statutory references and short titles read deterministically from official
 * bill text. Nothing here is inferred: a reference is listed only when the
 * text itself says a provision "is amended" or "is repealed", and a short
 * title only when the text says the Act "may be cited as" one.
 */

export type StatuteAction = "amended" | "repealed";
export type CodeReferences = { code: string; amended: string[]; repealed: string[] };

const UNIT = /\b(Sections?|Chapters?|Subchapters?|Articles?)\s/;
const NUMBER = /\d+[A-Z]?(?:\.\d+[A-Z]?)*/g;

function normalize(text: string): string {
  // Drop amendment markers so "[-Section 1.01-]" still reads as a reference, and collapse whitespace.
  return text.replace(/\{\+|\+\}|\[-|-\]/g, "").replace(/\\n/g, " ").replace(/\s+/g, " ");
}

/** "Section 37.001(b-1)" → ["37.001"]; "Sections 29.001, 29.002, and 29.003" → three numbers. */
function unitsOf(phrase: string): string[] {
  const m = UNIT.exec(phrase);
  if (!m) return [];
  const kind = m[1].replace(/s$/, "");
  // Only the leading list belongs to this kind ("Subchapter J, Chapter 37" names the chapter's subchapter).
  const rest = phrase.slice(m.index + m[0].length);
  if (kind === "Subchapter") {
    const sub = /^([A-Z0-9-]+),\s+Chapter\s+(\d+[A-Z]?)/.exec(rest);
    return sub ? [`Chapter ${sub[2]}, Subchapter ${sub[1]}`] : [];
  }
  // Subsection labels like "(b-1)" are not section numbers.
  return [...new Set(rest.replace(/\([^)]*\)/g, "").match(NUMBER) ?? [])].map((n) => `${kind} ${n}`);
}

/**
 * A match can start at an earlier, unrelated reference ("under Section 5, Penal
 * Code; Section 12, Education Code, is amended"). Keep the phrase from the last
 * unit keyword, extended back over "Subchapter X, " and over a list of the same
 * kind ("Sections 1, 2, and 3").
 */
function lastUnitPhrase(phrase: string): string {
  const keys = [...phrase.matchAll(/\b(Sections?|Chapters?|Subchapters?|Articles?) /g)];
  if (keys.length === 0) return phrase;
  let start = keys[keys.length - 1].index!;
  const before = phrase.slice(0, start);
  const sub = /Subchapter [A-Z0-9-]+, $/.exec(before);
  if (sub) start = sub.index;
  return phrase.slice(start);
}

export function statuteReferences(text: string | null): CodeReferences[] {
  if (!text) return [];
  const t = normalize(text);
  // The phrase may contain periods only inside numbers ("12.111").
  const re =
    /\b((?:Sections?|Chapters?|Subchapters?|Articles?) (?:[^.;:]|\.(?=\d)){1,160}?), ((?:[A-Z][a-z]+ ){1,4}Code), (?:is|are) (?:hereby )?(amended|repealed)\b/g;
  const byCode = new Map<string, { amended: Set<string>; repealed: Set<string> }>();
  for (const m of t.matchAll(re)) {
    const phrase = lastUnitPhrase(m[1]);
    const units = unitsOf(phrase);
    if (units.length === 0) continue;
    const code = m[2];
    const entry = byCode.get(code) ?? { amended: new Set(), repealed: new Set() };
    for (const u of units) entry[m[3] as StatuteAction].add(u);
    byCode.set(code, entry);
  }
  const order = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });
  return [...byCode.entries()]
    .map(([code, e]) => ({ code, amended: [...e.amended].sort(order), repealed: [...e.repealed].sort(order) }))
    .sort((a, b) => b.amended.length + b.repealed.length - (a.amended.length + a.repealed.length) || a.code.localeCompare(b.code));
}

/** The Act's short title, when the text states one: "This Act may be cited as the Texas Example Act." */
export function shortTitle(text: string | null): string | null {
  if (!text) return null;
  const m = /\bmay be cited as (?:the )?["“]?([A-Z][^".”]{2,120}?)["”]?\s*\./.exec(normalize(text));
  return m ? m[1].trim() : null;
}
