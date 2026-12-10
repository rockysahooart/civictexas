/**
 * A numbered figure in the manner of an administrative manual: figure number,
 * title, the graphic, then a caption with its sources. The caption always
 * states the numbers in words, so the figure never depends on the graphic.
 * Title rule, graphic, key, readout and caption share one width (max-w-3xl),
 * so every part of the figure starts and ends on the same lines.
 */
export function Figure({
  title,
  children,
  caption,
  sources,
  className,
}: {
  /** @deprecated Figure numbers were removed in the editorial pass; ignored. */
  number?: string;
  title: string;
  children: React.ReactNode;
  caption?: React.ReactNode;
  sources: { label: string; url: string; note?: string }[];
  className?: string;
}) {
  return (
    <figure className={`min-w-0 max-w-3xl lg:max-w-none ${className ?? ""}`}>
      {/* No rules: the title, its space and the caption's secondary ink frame the figure (five dividers a page at most). */}
      <p className="pb-4 font-medium">{title}</p>
      <div className="space-y-4">{children}</div>
      <figcaption className="mt-6 space-y-1 text-body">
        {caption && <div>{caption}</div>}
        <p className="text-ink-muted">
          Source:{" "}
          {sources.map((s, i) => (
            <span key={s.url + i}>
              {i > 0 && "; "}
              <a href={s.url} className="link">
                {s.label}
              </a>
              {s.note ? ` (${s.note})` : ""}
            </span>
          ))}
        </p>
      </figcaption>
    </figure>
  );
}
