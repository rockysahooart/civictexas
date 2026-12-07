"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { SystemNotice } from "@/components/admin/system-notice";
import { TRANSPARENCY } from "@/config/brand";
import { formatDate } from "@/lib/format";
import {
  LENSES,
  LENS_BY_ID,
  RECENT_DAYS,
  awaitingFor,
  groupBriefing,
  lensHasGroups,
  lensCounts,
  matchLenses,
  professionSections,
  type BriefingGroupId,
  type BriefingIndex,
  type BriefingMatch,
  type Implication,
  type LensKind,
} from "@/lib/impact/lenses";
import { useBriefingIndex } from "@/lib/impact/use-index";
import { usePreferences } from "@/lib/preferences";
import { keepLastWordsTogether } from "@/lib/typography";
import { cn } from "@/lib/utils";
import { BriefingItem } from "./briefing-item";

const NOUN: Record<LensKind, { one: string; many: string; your: string }> = {
  circumstances: { one: "circumstance", many: "circumstances", your: "Your circumstances" },
  professions: { one: "profession", many: "professions", your: "Your professions" },
};

const n = (x: number) => x.toLocaleString("en-US");
const plural = (x: number, one: string, many = `${one}s`) => `${n(x)} ${x === 1 ? one : many}`;

/**
 * My life and My profession: choose circumstances or professions, then read a briefing built in this browser
 * from the public index. Choices stay on this device (or only on this page); nothing is sent anywhere.
 */
export function BriefingApp({ kind }: { kind: LensKind }) {
  const { prefs, hydrated, toggle, set, setRemember, clear } = usePreferences();
  const { state, retry } = useBriefingIndex();
  const selected = prefs[kind];
  const index = state.status === "ready" ? state.index : null;
  const counts = useMemo(() => (index ? lensCounts(index.bills, index.subjects, kind) : null), [index, kind]);
  const matches = useMemo(
    () => (index ? matchLenses(index.bills, index.subjects, kind, selected) : []),
    [index, kind, selected],
  );
  const awaiting = useMemo(
    () => (index ? awaitingFor(index.bills, index.subjects, kind, selected) : 0),
    [index, kind, selected],
  );
  const briefingRef = useRef<HTMLHeadingElement>(null);
  const noun = NOUN[kind];
  const labels = selected.map((id) => LENSES[kind].find((l) => l.id === id)?.label).filter(Boolean) as string[];

  return (
    <div className="space-y-[var(--space-section)]">
      <section aria-labelledby="choose-heading" className="space-y-4">
        <ChooserDisclosure key={hydrated ? "ready" : "server"} startOpen={!hydrated || selected.length === 0}>
          {(open) => (
            <>
              <summary className="section-head flex min-h-11 cursor-pointer list-none flex-wrap items-baseline justify-between gap-x-4 gap-y-1 [&::-webkit-details-marker]:hidden">
                <h2 id="choose-heading" className="type-section">
                  {selected.length > 0 ? noun.your : `Choose your ${noun.many}`}
                </h2>
                <span className="text-sm">
                  {selected.length > 0 ? (
                    <>
                      <span className="text-ink-muted">{labels.join(" · ")}</span>{" "}
                      <span className="link">{open ? "Done" : "Change"}</span>
                    </>
                  ) : (
                    <span className="text-ink-muted">Optional. You can also read any one without saving it.</span>
                  )}
                </span>
              </summary>
              <LensChooser
                kind={kind}
                selected={selected}
                counts={counts}
                remember={prefs.remember}
                onToggle={(id) => toggle(kind, id)}
                onClear={() => set(kind, [])}
                onRemember={setRemember}
                onForget={clear}
              />
            </>
          )}
        </ChooserDisclosure>
      </section>

      {state.status === "error" ? (
        <SystemNotice tone="error" role="alert" title="The briefing can’t be loaded right now">
          <p>
            This is a problem on our side; the official records are not affected. Your choices are still saved in this
            browser.
          </p>
          <p>
            <button type="button" className="button mt-1" onClick={retry}>
              Try again
            </button>{" "}
            or{" "}
            <Link href="/bills" className="link">
              search the bill directory
            </Link>
            .
          </p>
        </SystemNotice>
      ) : !hydrated || selected.length === 0 ? (
        hydrated && <EmptyBriefing kind={kind} />
      ) : !index ? (
        <p role="status" className="type-section text-ink-muted">
          Preparing your briefing…
        </p>
      ) : (
        <section aria-labelledby="briefing-heading" className="space-y-[var(--space-section)]">
          <header className="space-y-2">
            <h2 id="briefing-heading" ref={briefingRef} tabIndex={-1} className="type-pillar focus:outline-none">
              Your briefing
            </h2>
            <BriefingSummary matches={matches} kind={kind} awaiting={awaiting} />
          </header>
          {matches.length === 0 ? (
            <NoMatches kind={kind} selected={selected} />
          ) : kind === "circumstances" ? (
            <PersonalBriefing matches={matches} index={index} />
          ) : (
            <ProfessionalBriefing matches={matches} selected={selected} index={index} />
          )}
        </section>
      )}
    </div>
  );
}

/** Open for a first visit; closed for a visitor who already chose, so their briefing comes first. Decided once. */
function ChooserDisclosure({ startOpen, children }: { startOpen: boolean; children: (open: boolean) => React.ReactNode }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <details open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      {children(open)}
    </details>
  );
}

function LensChooser({
  kind,
  selected,
  counts,
  remember,
  onToggle,
  onClear,
  onRemember,
  onForget,
}: {
  kind: LensKind;
  selected: string[];
  counts: Record<string, { qualified: number; awaiting: number }> | null;
  remember: boolean;
  onToggle: (id: string) => void;
  onClear: () => void;
  onRemember: (v: boolean) => void;
  onForget: () => void;
}) {
  const noun = NOUN[kind];
  return (
    <div className="space-y-5 pt-4">
      <fieldset>
        <legend className="sr-only">{noun.your}</legend>
        <ul className="grid gap-x-[var(--grid-gap)] border-t border-rule sm:grid-cols-2 xl:grid-cols-3 3xl:grid-cols-4">
          {LENSES[kind].map((lens) => {
            const c = counts?.[lens.id];
            const on = selected.includes(lens.id);
            return (
              <li key={lens.id} className="border-b border-rule">
                <label className="flex min-h-11 cursor-pointer gap-3 py-3">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => onToggle(lens.id)}
                    className="mt-1 size-5 shrink-0 accent-[var(--ink)]"
                    aria-labelledby={`${kind}-${lens.id}-name`}
                    aria-describedby={`${kind}-${lens.id}-desc`}
                  />
                  <span className="min-w-0 space-y-0.5">
                    <span id={`${kind}-${lens.id}-name`} className={cn("block", on ? "font-semibold" : "font-medium")}>
                      {lens.label}
                    </span>
                    <span id={`${kind}-${lens.id}-desc`} className="block text-sm text-ink-muted">
                      {keepLastWordsTogether(lens.description)}
                      <span className="meta block">
                        {!c
                          ? " "
                          : !lensHasGroups(lens)
                            ? "Not yet covered by impact analysis"
                            : `${plural(c.qualified, "bill")} with impact analysis`}
                      </span>
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => onRemember(e.target.checked)}
            className="size-5 accent-[var(--ink)]"
          />
          Remember my choices on this device
        </label>
        {selected.length > 0 && (
          <button type="button" className="button button-secondary" onClick={onClear}>
            Clear these {noun.many}
          </button>
        )}
        <button type="button" className="link min-h-11" onClick={onForget}>
          Forget all my choices
        </button>
      </div>
      <p className="measure text-sm text-ink-muted">
        {keepLastWordsTogether(
          "Your choices stay in this browser. They are not put in the address bar, sent to TexCivic or anyone else, or used to infer your views. There is no account.",
        )}{" "}
        <Link href={`${TRANSPARENCY.path}#personalization`} className="link">
          How briefings work
        </Link>
      </p>
    </div>
  );
}

export const AWAITING_PATH = "/awaiting-impact-analysis";

function BriefingSummary({ matches, kind, awaiting }: { matches: BriefingMatch[]; kind: LensKind; awaiting: number }) {
  return (
    <div className="measure space-y-1">
      <p className="type-lede">
        {matches.length === 0
          ? "No bill with a completed impact analysis affects your choices yet."
          : `${plural(matches.length, "bill")} could matter to ${kind === "circumstances" ? "your circumstances" : "your work"}.`}
      </p>
      <p className="text-sm text-ink-muted">
        {keepLastWordsTogether(
          "Each has a reviewed summary that cites the bill text to say who it affects and how. Whether a bill applies to you depends on its exact text and your situation. Nothing here is legal advice.",
        )}
      </p>
      {awaiting > 0 && (
        <p className="text-sm text-ink-muted">
          <Link href={AWAITING_PATH} className="link">
            {plural(awaiting, "more related bill")} {awaiting === 1 ? "awaits" : "await"} impact analysis
          </Link>
        </p>
      )}
    </div>
  );
}

const GROUP_TEXT: Record<BriefingGroupId, { title: string; note: string }> = {
  law: { title: "Became law", note: "Enacted bills. Each bill’s page gives the effective date the official history records." },
  actions: {
    title: "Recent official actions",
    note: `A committee hearing, vote or other official step after filing, in the last ${RECENT_DAYS} days.`,
  },
  filed: { title: "Recently filed", note: `Filed in the last ${RECENT_DAYS} days. A filed bill is a proposal, not a law.` },
  other: { title: "Other proposals", note: "Filed earlier, with no official step in the last two weeks. A proposal changes nothing unless it becomes law." },
};

function PersonalBriefing({ matches, index }: { matches: BriefingMatch[]; index: BriefingIndex }) {
  const now = useMemo(() => new Date(), []);
  const groups = groupBriefing(matches, now);
  return (
    <>
      {groups.map((g) => {
        if (g.matches.length === 0)
          return g.id === "actions" ? <EmptyGroup key={g.id} id={g.id} text={noActionsText(index)} /> : null;
        return <GroupList key={g.id} id={g.id} items={g.matches.map((match) => ({ match }))} />;
      })}
    </>
  );
}

function noActionsText(index: BriefingIndex) {
  const upcoming = index.sessions.find((s) => s.start_date && new Date(`${s.start_date}T12:00:00Z`) > new Date());
  return upcoming
    ? `No official step after filing in the last ${RECENT_DAYS} days. The ${upcoming.name} convenes on ${formatDate(upcoming.start_date)}, according to the session record; committee hearings and votes follow.`
    : `No official step after filing in the last ${RECENT_DAYS} days.`;
}

function EmptyGroup({ id, text }: { id: BriefingGroupId; text: string }) {
  return (
    <section aria-labelledby={`g-${id}`} className="space-y-2">
      <h3 id={`g-${id}`} className="section-head type-section">
        {GROUP_TEXT[id].title}
      </h3>
      <p className="measure text-ink-muted">{keepLastWordsTogether(text)}</p>
    </section>
  );
}

const STEP = 20;

function GroupList({
  id,
  items,
  collapsed = false,
  only,
  title,
  note,
  level = 3,
}: {
  id: string;
  items: { match: BriefingMatch; also?: Implication[] }[];
  collapsed?: boolean;
  only?: string;
  title?: string;
  note?: string;
  level?: 3 | 4;
}) {
  // Count the extra pages opened, not the rows shown, so a group that grows when a choice changes still shows its
  // first rows rather than a number frozen from an earlier selection.
  const [pages, setPages] = useState(0);
  const shown = Math.min(items.length, (collapsed ? 0 : level === 4 ? 5 : STEP) + pages * STEP);
  const text = GROUP_TEXT[id as BriefingGroupId];
  const H = level === 3 ? "h3" : "h4";
  const more = items.length - shown;
  return (
    <section aria-labelledby={`g-${id}`} className="space-y-3">
      <div className="space-y-1">
        <H id={`g-${id}`} className={cn("flex flex-wrap items-baseline gap-x-3", level === 3 ? "section-head type-section" : "type-subsection border-t border-ink pt-3")}>
          {title ?? text?.title}
          <span className="meta font-normal text-ink-muted">{plural(items.length, "bill")}</span>
        </H>
        {(note ?? text?.note) && <p className="measure text-sm text-ink-muted">{keepLastWordsTogether(note ?? text.note)}</p>}
      </div>
      {shown > 0 && (
        <ol className="border-t border-rule">
          {items.slice(0, shown).map(({ match, also }) => (
            <BriefingItem
              key={`${match.bill.session_id}-${match.bill.identifier}`}
              match={match}
              only={only}
              also={also}
              headingLevel={level === 3 ? 4 : 5}
            />
          ))}
        </ol>
      )}
      {more > 0 && (
        <button type="button" className="button button-secondary" onClick={() => setPages((p) => p + 1)}>
          {shown === 0 ? `Show ${plural(Math.min(STEP, more), "bill")}` : `Show ${n(Math.min(STEP, more))} more`}
          <span className="sr-only"> in {title ?? text?.title}</span>
          {more > STEP && <span className="font-normal text-ink-muted"> of {n(more)} remaining</span>}
        </button>
      )}
    </section>
  );
}

function ProfessionalBriefing({
  matches,
  selected,
  index,
}: {
  matches: BriefingMatch[];
  selected: string[];
  index: BriefingIndex;
}) {
  const sections = professionSections(matches, selected);
  const awaitingBy = useMemo(
    () => Object.fromEntries(selected.map((id) => [id, awaitingFor(index.bills, index.subjects, "professions", [id])])),
    [index, selected],
  );
  const now = useMemo(() => new Date(), []);
  const recent = groupBriefing(matches, now).find((g) => g.id === "actions")!.matches;
  return (
    <>
      {recent.length > 0 ? (
        <GroupList id="actions" items={recent.map((match) => ({ match }))} />
      ) : (
        <EmptyGroup id="actions" text={noActionsText(index)} />
      )}
      {sections.map((s) => (
        <section key={s.lens.id} aria-labelledby={`p-${s.lens.id}`} className="space-y-6">
          <header className="section-head space-y-1">
            <h3 id={`p-${s.lens.id}`} className="type-pillar text-[clamp(1.75rem,1.5rem+1vw,2.5rem)]">
              {s.lens.label}
            </h3>
            <p className="measure text-sm text-ink-muted">
              {s.total > 0
                ? `${plural(s.total, "bill")} with a completed impact analysis. Grouped by the official subjects each was filed under.`
                : keepLastWordsTogether(
                    lensHasGroups(s.lens)
                      ? `No bill with a completed impact analysis affects ${s.lens.label.toLowerCase()} work yet.`
                      : `Impact analysis doesn’t yet identify ${s.lens.label.toLowerCase()} work as a group of its own, so no bill can be placed here without guessing.`,
                  )}{" "}
              {awaitingBy[s.lens.id] > 0 && (
                <Link href={AWAITING_PATH} className="link">
                  {plural(awaitingBy[s.lens.id], "related bill")} {awaitingBy[s.lens.id] === 1 ? "awaits" : "await"} analysis
                </Link>
              )}
            </p>
          </header>
          {s.groups.map((g) => (
            <GroupList
              key={g.implication?.id ?? "other"}
              id={`${s.lens.id}-${g.implication?.id ?? "other"}`}
              title={g.implication?.label ?? "Other"}
              note={
                g.implication
                  ? g.implication.description
                  : "Not filed under a subject that places it in one of the groups above."
              }
              items={g.matches}
              only={s.lens.id}
              level={4}
            />
          ))}
          <div className="space-y-1 border-t border-ink pt-3">
            <h4 className="type-subsection">Professional responsibilities</h4>
            <p className="measure text-sm text-ink-muted">
              {keepLastWordsTogether(
                "Duties a bill places on people in this profession can only be identified from its text, by a reviewed summary. None has been classified this way yet, so this group is empty rather than guessed.",
              )}
            </p>
          </div>
        </section>
      ))}
    </>
  );
}

function EmptyBriefing({ kind }: { kind: LensKind }) {
  return (
    <section aria-labelledby="empty-heading" className="measure space-y-2">
      <h2 id="empty-heading" className="type-section">
        Your briefing appears here
      </h2>
      <p>
        {kind === "circumstances"
          ? "Choose one or more circumstances above. You can choose several, change them at any time, or untick “Remember” to look without saving anything."
          : "Choose one or more professions above. Bills are grouped by what they concern for that work: licensing, regulation, pay, compliance, taxes and more."}
      </p>
      <p className="text-sm text-ink-muted">
        Prefer to browse?{" "}
        <Link href="/bills" className="link">
          Search or browse every bill
        </Link>
        .
      </p>
    </section>
  );
}

function NoMatches({ kind, selected }: { kind: LensKind; selected: string[] }) {
  const uncovered = selected
    .map((id) => LENS_BY_ID[kind].get(id))
    .filter((l) => l && !lensHasGroups(l))
    .map((l) => l!.label);
  return (
    <div className="measure space-y-2">
      <p>
        {keepLastWordsTogether(
          `Only bills whose reviewed summary names who they affect, and cites the text, appear in a briefing. None of those affects these ${NOUN[kind].many} yet.`,
        )}
      </p>
      {uncovered.length > 0 && (
        <p className="text-sm text-ink-muted">
          {keepLastWordsTogether(
            `Impact analysis doesn’t yet identify ${uncovered.join(", ").toLowerCase()} as a group of its own.`,
          )}
        </p>
      )}
      <p>
        <Link href={AWAITING_PATH} className="link">
          Bills awaiting impact analysis
        </Link>{" "}
        ·{" "}
        <Link href="/bills" className="link">
          Search every bill
        </Link>
      </p>
    </div>
  );
}
