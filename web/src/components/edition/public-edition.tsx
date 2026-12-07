import Link from "next/link";
import { formatDate } from "@/lib/format";
import { keyDate, publicStories, standingOf, themesOf } from "@/lib/impact/edition";
import type { EligibleBill } from "@/lib/impact/lenses";
import type { TakingEffect } from "@/lib/impact/server";
import { keepLastWordsTogether } from "@/lib/typography";
import { Story, billHref } from "./story";

/**
 * What's changing in Texas: the same for every reader, always shown. Stories are chosen by how broadly the
 * reviewed analysis says a bill could reach people, one everyday theme at a time, never by party, sponsor or
 * popularity.
 */
export function PublicEdition({ bills }: { bills: EligibleBill[] }) {
  const stories = publicStories(bills, 7);
  const [lead, ...rest] = stories;
  const themes = themesOf(bills.filter((b) => standingOf(b) !== "stopped")).filter((t) => t.total > 0);
  if (!lead) return null;
  return (
    <section aria-labelledby="texas-heading" id="texas" className="grid-page gap-y-10">
      <div className="col-span-full space-y-2">
        <h2 id="texas-heading" className="section-head type-pillar">
          What’s changing in Texas
        </h2>
        <p className="measure text-ink-muted">
          {keepLastWordsTogether(
            "The proposals whose reviewed analysis reaches the most people, across everyday life. The same for every reader.",
          )}
        </p>
      </div>
      <Story bill={lead} size="lead" className="col-span-full lg:col-span-8 3xl:col-span-10" />
      <ul className="story-columns col-span-full content-start lg:col-span-4 3xl:col-span-6">
        {rest.slice(0, 3).map((b) => (
          <li key={`${b.session_id}-${b.identifier}`}>
            <Story bill={b} size="brief" />
          </li>
        ))}
      </ul>
      {rest.length > 3 && (
        <ul className="story-columns col-span-full">
          {rest.slice(3).map((b) => (
            <li key={`${b.session_id}-${b.identifier}`}>
              <Story bill={b} size="brief" />
            </li>
          ))}
        </ul>
      )}

      <div className="col-span-full space-y-6">
        <h3 className="type-section">By part of life</h3>
        <ul className="themes">
          {themes.map((t) => (
            <li key={t.id} className="theme">
              <p className="type-numeral" aria-hidden="true">
                {t.total}
              </p>
              <h4 className="type-subsection">
                {t.label}
                <span className="sr-only">: {t.total} bills</span>
              </h4>
              <p className="text-sm text-ink-muted">
                {keepLastWordsTogether(`bills whose analysis names ${t.noun}`)}
              </p>
              <ul className="space-y-1.5 pt-1 text-[0.9375rem] leading-[1.4]">
                {t.matches.slice(0, 3).map((m) => (
                  <li key={`${m.bill.session_id}-${m.bill.identifier}`}>
                    <Link href={billHref(m.bill)} className="link">
                      {keepLastWordsTogether(m.bill.analysis.headline)}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * Laws taking effect soon. Only enacted laws whose official history states a future effective date are listed.
 * When there are none, the page says so, and says when the Legislature next meets and the dates its proposals give,
 * each marked "if passed".
 */
export function TakingEffectSection({
  laws,
  bills,
  nextSession,
}: {
  laws: TakingEffect[];
  bills: EligibleBill[];
  nextSession: { name: string; start_date: string } | null;
}) {
  const proposals = bills.filter((b) => standingOf(b) === "proposal");
  const effective = new Map<string, number>();
  const elections = new Map<string, number>();
  for (const b of proposals) {
    const k = keyDate(b.analysis.effective);
    if (!k) continue;
    const m = k.kind === "election" ? elections : effective;
    m.set(k.date, (m.get(k.date) ?? 0) + 1);
  }
  const top = (m: Map<string, number>, n: number) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
  return (
    <section aria-labelledby="taking-effect-heading" id="taking-effect" className="grid-page gap-y-6">
      <div className="col-span-full space-y-2 lg:col-span-4 3xl:col-span-5">
        <h2 id="taking-effect-heading" className="section-head type-section">
          Laws taking effect soon
        </h2>
        <p className="text-sm text-ink-muted">
          {keepLastWordsTogether("Dates from the Legislature’s official history only. A proposal’s date applies only if it passes.")}
        </p>
      </div>
      <div className="col-span-full space-y-5 lg:col-span-8 3xl:col-span-11">
        {laws.length > 0 ? (
          <ul className="space-y-3">
            {laws.map((l) => (
              <li key={`${l.session_id}-${l.identifier}`} className="grid gap-x-6 sm:grid-cols-[9rem_minmax(0,1fr)]">
                <span className="type-subsection tabular-nums">{formatDate(l.date)}</span>
                <span>
                  <Link href={billHref(l)} className="link font-semibold">
                    {l.identifier}
                  </Link>{" "}
                  <span className="type-official">{l.caption}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="type-lede measure">
            {keepLastWordsTogether(
              "No law on this site has an effective date still ahead in its official history.",
            )}
          </p>
        )}
        <dl className="calendar">
          {nextSession && (
            <div>
              <dt className="type-label text-ink-muted">Next session convenes</dt>
              <dd className="type-subsection">{formatDate(nextSession.start_date)}</dd>
              <dd className="text-sm text-ink-muted">{nextSession.name}. Bills filed now can pass only after it meets.</dd>
            </div>
          )}
          {top(effective, 2).map(([date, n]) => (
            <div key={date}>
              <dt className="type-label text-ink-muted">If passed</dt>
              <dd className="type-subsection">{date}</dd>
              <dd className="text-sm text-ink-muted">
                {keepLastWordsTogether(`${n} analyzed ${n === 1 ? "proposal says it" : "proposals say they"} would take effect then.`)}
              </dd>
            </div>
          ))}
          {top(elections, 1).map(([date, n]) => (
            <div key={date}>
              <dt className="type-label text-ink-muted">Constitutional amendment election</dt>
              <dd className="type-subsection">{date}</dd>
              <dd className="text-sm text-ink-muted">
                {keepLastWordsTogether(
                  `${n} analyzed proposed ${n === 1 ? "amendment" : "amendments"} would go to voters then, if the Legislature passes ${n === 1 ? "it" : "them"} by a two-thirds vote in each chamber.`,
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
