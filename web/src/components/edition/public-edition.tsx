import Link from "next/link";
import { KeepTogether } from "@/components/keep-together";
import { formatDate } from "@/lib/format";
import { keyDate, publicStories, standingOf, themesOf } from "@/lib/impact/edition";
import type { EligibleBill } from "@/lib/impact/lenses";
import type { TakingEffect } from "@/lib/impact/server";
import { keepLastWordsTogether } from "@/lib/typography";
import { More } from "@/components/more";
import { Story, StoryGrid, billHref } from "./story";

/**
 * What's changing in Texas: the same for every reader, always shown. Stories are chosen by how broadly the
 * reviewed analysis says a bill could reach people, one everyday theme at a time, never by party, sponsor or
 * popularity.
 */
export function PublicEdition({ bills }: { bills: EligibleBill[] }) {
  const stories = publicStories(bills, 9);
  const [lead, ...rest] = stories;
  const item = (b: EligibleBill) => ({ key: `${b.session_id}-${b.identifier}`, node: <Story bill={b} size="brief" /> });
  const themes = themesOf(bills.filter((b) => standingOf(b) !== "stopped")).filter((t) => t.total > 0);
  if (!lead) return null;
  return (
    <section aria-labelledby="texas-heading" id="texas" className="split">
      <div className="split__aside">
        <h2 id="texas-heading" className="section-head type-pillar">
          What’s happening in Texas
        </h2>
        <p className="caption-aside measure text-ink-muted">
          {keepLastWordsTogether("Analyzed bills relevant to the most people.")}
        </p>
      </div>
      <div className="split__main edition">
      {/* The featured story across both columns, then four two by two (StoryGrid); the other four follow "Show 4 more
          bills", so each step fills its rows. */}
      <StoryGrid lead={<Story bill={lead} size="lead" />} rest={rest.map(item)} shown={4} />

      <div className="space-y-6">
        <h3 className="type-section font-normal">By topic</h3>
        {/* Each topic's count and first bills: a second way in, one step away. */}
        <More label={`Show ${themes.length} topics`} less="Hide the topics">
        <ul className="themes">
          {themes.map((t) => (
            <li key={t.id} className="theme">
              <h4 className="type-subsection font-medium">
                {t.label}{" "}
                <span className="font-normal text-ink-muted tabular-nums">
                  · {t.total} {t.total === 1 ? "bill" : "bills"}
                </span>
              </h4>
              <ul className="toc">
                {t.matches.slice(0, 3).map((m) => (
                  <li key={`${m.bill.session_id}-${m.bill.identifier}`}>
                    <Link href={billHref(m.bill)} className="toc-link">
                      <KeepTogether text={m.bill.analysis.headline} />
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        </More>
      </div>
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
    <section aria-labelledby="taking-effect-heading" id="taking-effect" className="split">
      <div className="split__aside">
        <h2 id="taking-effect-heading" className="section-head type-section">
          Dates ahead
        </h2>
        <p className="caption-aside text-ink-muted">
          {keepLastWordsTogether("A bill’s date applies only if it passes.")}
        </p>
        <p>
          <Link href="/calendar" className="link">
            Every date in the calendar
          </Link>
        </p>
      </div>
      <div className="split__main space-y-6 pt-3">
        {laws.length > 0 ? (
          <ul className="space-y-3">
            {laws.map((l) => (
              <li key={`${l.session_id}-${l.identifier}`} className="grid gap-x-6 sm:grid-cols-[11rem_minmax(0,1fr)] lg:grid-cols-[var(--span-2)_minmax(0,1fr)] lg:gap-x-[var(--grid-gap)]">
                <span className="tabular-nums">{formatDate(l.date)}</span>
                <span>
                  <Link href={billHref(l)} className="toc-link font-medium">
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
              <dt className="font-medium tabular-nums">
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
