export default function Loading() {
  return (
    <div className="space-y-5" aria-busy="true">
      <p role="status" className="filing-label text-ink-muted">
        Retrieving records…
      </p>
      <div className="h-9 w-1/2 max-w-48 bg-surface-sunken" />
      <div className="h-24 w-full border-y-2 border-ink bg-surface" />
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="space-y-2 border-b border-rule pb-4">
          <div className="h-5 w-1/3 max-w-28 bg-surface-sunken" />
          <div className="h-4 w-full max-w-2xl bg-surface-sunken" />
        </div>
      ))}
    </div>
  );
}
