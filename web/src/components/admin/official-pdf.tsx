/**
 * The official PDF of a bill version, for when there is no reliable web text.
 * On wider screens the PDF is shown in place; phones open it in their own PDF
 * viewer, which reads far better than an embedded frame. The link always works.
 */
export function OfficialPdf({ url, title }: { url: string; title: string }) {
  return (
    <div className="space-y-2">
      <p>
        <a href={url} className="button inline-flex">
          Open the official PDF<span className="sr-only">: {title}</span>
        </a>
      </p>
      <div className="hidden border border-rule bg-surface sm:block">
        <iframe src={url} title={`Official PDF: ${title}`} loading="lazy" className="block h-[80vh] w-full" />
      </div>
    </div>
  );
}
