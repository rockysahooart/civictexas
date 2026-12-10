import { formatDate } from "@/lib/format";
import { More } from "@/components/more";
import { PARTICIPATION_REVIEWED, type Participation, type ParticipationItem } from "@/lib/participation";

/**
 * "How can you get involved?": participation steps derived from the verified
 * record (src/lib/participation.ts). Set as an editorial index: a lede, then
 * what you can do now in view; what opens only if the bill advances is one step
 * away, as a continuation ("If the bill moves forward (5 steps)"). No cards, buttons or
 * promotional calls to action; every link goes to an official government site
 * and sends no referrer.
 */
export function ParticipationList({ guidance, idPrefix = "involved" }: { guidance: Participation; idPrefix?: string }) {
  return (
    <div className="space-y-10">
      <p className="type-record measure font-normal text-pretty">{guidance.lede}</p>

      <ItemGroup id={`${idPrefix}-now`} title="What you can do now" items={guidance.now} />

      {guidance.later.length > 0 ? (
        <More
          id={`${idPrefix}-later-steps`}
          label={`If the bill moves forward (${guidance.later.length} ${guidance.later.length === 1 ? "step" : "steps"})`}
          less="Hide later steps"
        >
          <ItemGroup id={`${idPrefix}-later`} title="If the bill moves forward" items={guidance.later} muted />
        </More>
      ) : (
        guidance.laterNote && (
          <section aria-labelledby={`${idPrefix}-later-heading`} className="space-y-2">
            <h3 id={`${idPrefix}-later-heading`} className="type-subsection">
              What comes next
            </h3>
            <p className="measure">{guidance.laterNote}</p>
          </section>
        )
      )}

      <p className="measure text-body text-ink-muted">
        Links go to official government websites. You contact officials there; we don&apos;t collect or send anything for
        you. Links checked <span className="meta">{formatDate(PARTICIPATION_REVIEWED)}</span>.
      </p>
    </div>
  );
}

function ItemGroup({
  id,
  title,
  items,
  muted,
}: {
  id: string;
  title: string;
  items: ParticipationItem[];
  muted?: boolean;
}) {
  return (
    <section aria-labelledby={`${id}-heading`} className="space-y-2">
      <h3 id={`${id}-heading`} className="type-subsection">
        {title}
      </h3>
      <ol className="space-y-6">
        {items.map((item) => (
          // The action in whole columns of the page grid (3, or 2 from 1920 where the answer column is 5 wide), so
          // its explanation starts on a column line.
          <li
            key={item.key}
            className="grid gap-x-6 gap-y-1.5 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] lg:grid-cols-[var(--span-3)_minmax(0,1fr)] lg:gap-x-[var(--grid-gap)] 3xl:grid-cols-[var(--span-2)_minmax(0,1fr)]"
          >
            <h4 className={muted ? "font-medium text-ink-muted" : "font-medium"}>{item.title}</h4>
            <div className="min-w-0 space-y-2">
              <p className="measure text-pretty">{item.body}</p>
              {item.links.length > 0 && (
                <ul className="flex flex-wrap gap-x-5 gap-y-1">
                  {item.links.map((l) => (
                    <li key={l.href}>
                      <a href={l.href} rel="external noreferrer" className="link inline-flex min-h-11 items-center sm:min-h-6">
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
