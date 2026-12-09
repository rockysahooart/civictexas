/**
 * Renders text so its last two words never wrap apart, even when the second-to-last word has a hyphen the browser
 * could break at ("child-care workers."). keepLastWordsTogether binds with a no-break space, which doesn't stop a
 * break after the hyphen; this wraps the last two words in one unbreakable piece instead (.keep-together), which still
 * wraps inside itself when the two words are wider than the column. The text itself is unchanged.
 */
export function KeepTogether({ text, maxTail = 30 }: { text: string; maxTail?: number }) {
  const trimmed = text.trimEnd();
  const words = trimmed.split(/\s+/);
  if (words.length < 4) return <>{text}</>;
  const tail = words.slice(-2).join(" ");
  if (tail.length > maxTail) return <>{text}</>;
  const head = trimmed.slice(0, trimmed.length - tail.length);
  return (
    <>
      {head}
      <span className="keep-together">{tail}</span>
    </>
  );
}
