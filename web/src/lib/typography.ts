/**
 * Typographic helpers for the permanent "no single-word last line" rule.
 *
 * CSS does the work where it can (text-wrap: balance for headings, pretty for
 * running text; see globals.css). Browsers without text-wrap: pretty can still
 * leave one word alone on the last line, so short strings rendered as captions,
 * descriptions and Help Mode notes also bind their last two words with a
 * no-break space. The copy itself is unchanged: only the final space is swapped.
 */

const NBSP = " ";

/** Bind the last two words of `text` so they always wrap together.
 *  Leaves very short strings (fewer than four words) and long last words alone,
 *  since binding those could push a line past a narrow column. */
export function keepLastWordsTogether(text: string, maxTailLength = 30): string {
  const trimmed = text.replace(/\s+$/, "");
  const trailing = text.slice(trimmed.length);
  const words = trimmed.split(/\s+/);
  if (words.length < 4) return text;
  const tail = `${words[words.length - 2]} ${words[words.length - 1]}`;
  if (tail.length > maxTailLength) return text;
  const lastSpace = trimmed.lastIndexOf(" ");
  if (lastSpace < 0) return text;
  return `${trimmed.slice(0, lastSpace)}${NBSP}${trimmed.slice(lastSpace + 1)}${trailing}`;
}
