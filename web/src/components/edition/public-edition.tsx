import Link from "next/link";
import { KeepTogether } from "@/components/keep-together";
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
          What’s happening in Texas
        </h2>
        <p className="measure text-ink-muted">
          {keepLastWordsTogether("The bills we’ve analyzed that are relevant to the most people. Everyone sees this list.")}
        </p>
      </div>
      <Story bill={lead} size="lead" className="edition__lead col-span-full lg:col-span-7 3xl:col-span-9" />
      <ul className="edition__side col-span-full space-y-10 lg:col-span-5 3xl:col-span-7">
        {rest.slice(0, 2).map((b) => (
          <li key={`${b.session_id}-${b.identifier}`}>
            <Story bill={b} size="brief" />
          </li>
        ))}
      </ul>
      {rest.length > 2 && (
        <ul className="story-columns col-span-full">
          {rest.slice(2).map((b) => (
            <li key={`${b.session_id}-${b.identifier}`}>
              <Story bill={b} size="brief" />
            </li>
          ))}
        </ul>
      )}

      <div className="col-span-full space-y-6">
        <h3 className="type-section">By topic</h3>
        <ul className="themes">
          {themes.map((t) => (
            <li key={t.id} className="theme">
              <h4 className="type-subsection">
                {t.label}{" "}
                <span className="font-normal text-ink-muted tabular-nums">
                  · {t.total} {t.total === 1 ? "bill" : "bills"}
                </span>
              </h4>
              <ul className="space-y-2 leading-[1.45]">
                {t.matches.slice(0, 3).map((m) => (
                  <li key={`${m.bill.session_id}-${m.bill.identifier}`}>
                    <Link href={billHref(m.bill)} className="link">
                      <KeepTogether text={m.bill.analysis.headline} />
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
  const rows: { date: string; text: string; label: string }[] = [
    ...(nextSession
      ? [{ date: formatDate(nextSession.start_date), label: "Session begins", text: `The ${nextSession.name} begins. Bills filed now can pass only after it meets.` }]
      : []),
    ...top(effective, 2).map(([date, n]) => ({
      date,
      label: "If passed",
      text: `${n} ${n === 1 ? "bill" : "bills"} we’ve analyzed would take effect, if passed.`,
    })),
    ...top(elections, 1).map(([date, n]) => ({
      date,
      label: "Election",
      text: `Voters would decide on ${n} proposed constitutional ${n === 1 ? "amendment" : "amendments"}, if the Legislature passes ${n === 1 ? "it" : "them"} by a two-thirds vote in each chamber.`,
    })),
  ];
  return (
    <section aria-labelledby="taking-effect-heading" id="taking-effect" className="grid-page gap-y-6">
      <div className="col-span-full space-y-2 lg:col-span-4 3xl:col-span-5">
        <h2 id="taking-effect-heading" className="section-head type-section">
          Dates ahead
        </h2>
        <p className="text-ink-muted">
          {keepLastWordsTogether("From the Legislature’s official record. A bill’s date counts only if it passes.")}
        </p>
      </div>
      <div className="col-span-full space-y-6 pt-3 lg:col-span-8 3xl:col-span-11">
        {laws.length > 0 ? (
          <ul className="space-y-3">
            {laws.map((l) => (
              <li key={`${l.session_id}-${l.identifier}`} className="grid gap-x-6 sm:grid-cols-[11rem_minmax(0,1fr)]">
                <span className="font-semibold tabular-nums">{formatDate(l.date)}</span>
                <span>
                  <Link href={billHref(l)} className="link font-semibold">
                    {l.identifier}
                  </Link>{" "}
                  takes effect: <span className="type-official">{l.caption}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="measure">No new laws are set to take effect soon.</p>
        )}
        <dl className="dates">
          {rows.map((r) => (
            <div key={`${r.label}-${r.date}`}>
              <dt className="font-semibold tabular-nums">
                {r.date}
                <span className="sr-only">, {r.label.toLowerCase()}</span>
              </dt>
              <dd className="measure"><KeepTogether text={r.text} /></dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
