/**
 * A numbered figure in the manner of an administrative manual: figure number,
 * title, the graphic, then a caption with its sources. The caption always
 * states the numbers in words, so the figure never depends on the graphic.
 */
export function Figure({
  number,
  title,
  children,
  caption,
  sources,
  className,
}: {
  /** e.g. "02.1". Shown as "Fig. 02.1". */
  number: string;
  title: string;
  children: React.ReactNode;
  caption?: React.ReactNode;
  sources: { label: string; url: string; note?: string }[];
  className?: string;
}) {
  return (
    <figure className={`border border-rule bg-surface ${className ?? ""}`}>
      <div className="flex flex-wrap items-baseline gap-x-3 border-b border-rule px-3 py-2">
        <span className="filing-label text-accent-deep">Fig. {number}</span>
        <span className="font-semibold">{title}</span>
      </div>
      <div className="space-y-3 p-3">{children}</div>
      <figcaption className="space-y-1 border-t border-rule px-3 py-2 text-sm">
        {caption && <div>{caption}</div>}
        <p className="meta text-ink-muted">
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
