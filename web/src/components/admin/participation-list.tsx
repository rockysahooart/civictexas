import { HelpNote } from "@/components/help/help-note";
import { formatDate } from "@/lib/format";
import { PARTICIPATION_REVIEWED, type Participation, type ParticipationItem } from "@/lib/participation";

/**
 * "How can you get involved?": participation steps derived from the verified
 * record (src/lib/participation.ts). Set as an editorial index: a lede, then
 * ruled rows under "Open now" and "If it advances". No cards, buttons or
 * promotional calls to action; every link goes to an official government site
 * and sends no referrer.
 */
export function ParticipationList({ guidance, idPrefix = "involved" }: { guidance: Participation; idPrefix?: string }) {
  // Each Help Mode note appears once, at the first step it explains.
  const seen = new Set<string>();
  const firstHelp = new Set<string>();
  for (const item of [...guidance.now, ...guidance.later]) {
    if (item.helpId && !seen.has(item.helpId)) {
      seen.add(item.helpId);
      firstHelp.add(item.key);
    }
  }
  return (
    <div className="space-y-10">
      <p className="type-record measure font-normal text-pretty">{guidance.lede}</p>

      <ItemGroup id={`${idPrefix}-now`} title="Open now" items={guidance.now} firstHelp={firstHelp} />

      {guidance.later.length > 0 ? (
        <ItemGroup id={`${idPrefix}-later`} title="If it advances" items={guidance.later} firstHelp={firstHelp} muted />
      ) : (
        guidance.laterNote && (
          <section aria-labelledby={`${idPrefix}-later-heading`} className="space-y-2">
            <h3 id={`${idPrefix}-later-heading`} className="type-subsection">
              What comes next
            </h3>
            <p className="measure border-t border-rule pt-3">{guidance.laterNote}</p>
          </section>
        )
      )}

      <p className="measure text-sm text-ink-muted">
        Links go to official government websites. Contacting officials happens there: we don&apos;t collect, store or
        send anything for you. Links checked <span className="meta">{formatDate(PARTICIPATION_REVIEWED)}</span>.
      </p>
    </div>
  );
}

function ItemGroup({
  id,
  title,
  items,
  firstHelp,
  muted,
}: {
  id: string;
  title: string;
  items: ParticipationItem[];
  firstHelp: Set<string>;
  muted?: boolean;
}) {
  return (
    <section aria-labelledby={`${id}-heading`} className="space-y-2">
      <h3 id={`${id}-heading`} className="type-subsection">
        {title}
      </h3>
      <ol className="border-b border-rule">
        {items.map((item) => (
          <li
            key={item.key}
            className="grid gap-x-6 gap-y-1.5 border-t border-rule py-4 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]"
          >
            <h4 className={muted ? "font-medium text-ink-muted" : "font-medium"}>{item.title}</h4>
            <div className="min-w-0 space-y-2">
              <p className="measure text-pretty">{item.body}</p>
              {item.links.length > 0 && (
                <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
                  {item.links.map((l) => (
                    <li key={l.href}>
                      <a href={l.href} rel="external noreferrer" className="link inline-flex min-h-11 items-center sm:min-h-0">
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              {item.helpId && firstHelp.has(item.key) && <HelpNote id={item.helpId} />}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
