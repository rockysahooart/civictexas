import type { Metadata } from "next";
import Link from "next/link";
import { keepLastWordsTogether } from "@/lib/typography";
import { COVERAGE } from "@/config/coverage";
import { PageHeader } from "@/components/admin/page-header";
import { DirectoryEntry } from "@/components/directory/directory-entry";
import { ImpactDirectory } from "@/components/directory/impact-directory";
import { SheetDisclosure } from "@/components/sheet";
import { PreviewLinks } from "@/components/directory/preview-links";
import { RecordPreview } from "@/components/directory/record-preview";
import { SystemNotice } from "@/components/admin/system-notice";
import { HelpNote } from "@/components/help/help-note";
import { Term } from "@/components/help/term";
import { CoverageNotice, DataUnavailable } from "@/components/notices";
import { RememberSearch } from "@/components/search-context";
import { OFFICIAL_SITE } from "@/config/brand";
import {
  getBillPreview,
  getFreshness,
  getSessions,
  getTopics,
  searchBills,
  type BillPreview,
} from "@/lib/bills";
import { DataUnavailableError } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { sessionIsFinal } from "@/lib/freshness";
import {
  PAGE_SIZE,
  billsHref,
  billSlug,
  defaultSort,
  parseBillFilters,
  parseBillSlug,
} from "@/lib/search-params";
import { STATUS_LABELS, statusLabel } from "@/lib/status";
import { getImpactIndex } from "@/lib/impact/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "All bills" };

const topicName = (t: string) => t.replace(/\s*\([A-Z]\d+\)$/, "");

const SORT_DESCRIPTIONS = {
  filed: "newest filings first",
  recent: "most recent action first",
  number: "by bill number",
  relevance: "best matches first",
} as const;

export default async function BillsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const filters = parseBillFilters(raw);

  let data;
  try {
    const [sessions, topics, results, freshness, index] = await Promise.all([
      getSessions(),
      getTopics(filters.session),
      searchBills(filters),
      getFreshness(),
      // Plain-language headlines for analyzed bills. The directory works without them.
      getImpactIndex().catch(() => null),
    ]);
    const headlines = new Map(
      (index?.bills ?? []).flatMap((b) => (b.analysis ? [[`${b.session_id}-${b.identifier}`, b.analysis.headline] as const] : [])),
    );
    // The record shown in the preview pane (desktop): the one asked for, else the first result.
    const asked =
      typeof raw.preview === "string"
        ? /^(\d{2,3}(?:R|\d))-(.+)$/.exec(raw.preview)
        : null;
    const askedBill = asked ? parseBillSlug(asked[2]) : null;
    const target =
      asked && askedBill
        ? { session: asked[1], ...askedBill }
        : results.bills[0]
          ? {
              session: results.bills[0].session_id,
              billType: results.bills[0].bill_type,
              number: results.bills[0].bill_number,
            }
          : null;
    let preview: BillPreview | null = target
      ? await getBillPreview(target.session, target.billType, target.number)
      : null;
    if (!preview && asked && results.bills[0]) {
      const b = results.bills[0];
      preview = await getBillPreview(b.session_id, b.bill_type, b.bill_number);
    }
    data = { sessions, topics, results, freshness, preview, headlines };
  } catch (error) {
    if (error instanceof DataUnavailableError) {
      return (
        <div className="space-y-6">
          <h1 className="type-title">All bills</h1>
          <DataUnavailable />
        </div>
      );
    }
    throw error;
  }

  const { sessions, topics, results, freshness, preview, headlines } = data;
  const totalPages = Math.max(1, Math.ceil(results.total / PAGE_SIZE));
  const base = {
    q: filters.q,
    session: filters.session,
    chamber: filters.chamber,
    status: filters.status,
    topic: filters.topic,
    sort: filters.sort === defaultSort(filters.q) ? null : filters.sort,
  };
  const active = [
    filters.session && { key: "session", label: `Session ${filters.session}` },
    filters.chamber && {
      key: "chamber",
      label:
        filters.chamber === "house"
          ? "Filed in the House"
          : "Filed in the Senate",
    },
    filters.status && { key: "status", label: statusLabel(filters.status) },
    filters.topic && { key: "topic", label: topicName(filters.topic) },
  ].filter(Boolean) as { key: keyof typeof base; label: string }[];
  const hasFilters = Boolean(filters.q || active.length);
  // Values the visitor typed that we couldn't use: say so instead of silently ignoring them.
  const ignored = (
    ["session", "status", "chamber", "sort", "page"] as const
  ).filter((k) => {
    const v = raw[k];
    const value = Array.isArray(v) ? v[0] : v;
    if (!value) return false;
    if (k === "page") return String(filters.page) !== value;
    return k === "sort" ? filters.sort !== value : filters[k] !== value;
  });
  // The oldest check across sessions still in progress, so the line never
  // overstates freshness. Concluded sessions are final and don't count.
  const checkedLine = (() => {
    const checks = freshness
      .filter(
        (f) =>
          !sessionIsFinal(
            sessions.find((s) => s.id === f.session_id)?.end_date ?? null,
          ),
      )
      .map((f) => f.last_successful_at)
      .filter(Boolean) as (string | Date)[];
    if (checks.length === 0)
      return freshness.length > 0
        ? "Sessions shown have ended; their records are final"
        : "Not yet checked against the official source";
    const oldest = checks.reduce((a, b) => (new Date(a) < new Date(b) ? a : b));
    return `Last checked ${formatDateTime(oldest)}`;
  })();
  const first = (filters.page - 1) * PAGE_SIZE + 1;
  const last = Math.min(filters.page * PAGE_SIZE, results.total);

  return (
    <div className="space-y-[var(--space-group)]">
      <RememberSearch />
      {/* Figma 14: title, lead and search in columns 1–8; the help rail starts level with the title in columns 9–12. */}
      <div className="grid-page gap-y-[var(--space-stack)]">
        <div className="col-span-full space-y-[var(--space-stack)] lg:col-span-8 3xl:in-data-[help=off]:col-span-full">
          <PageHeader
            title="All bills"
            lead={keepLastWordsTogether("Every bill we have from the Texas Legislature, with its official record.")}
            meta={<CoverageNotice checked={checkedLine} />}
          />

          <form
            method="get"
            action="/bills"
            role="search"
            id="search"
            aria-label="Search bills"
            className="directory-controls scroll-mt-28 space-y-4 pt-[var(--space-stack)]"
          >
            <div>
              <label htmlFor="q" className="mb-1.5 block font-medium">
                Search by bill number or words
              </label>
              <div className="flex gap-2">
                <input
                  id="q"
                  name="q"
                  type="search"
                  defaultValue={filters.q}
                  placeholder="For example, HB 2 or property tax"
                  className="control control-search"
                />
                <button
                  type="submit"
                  className="button min-h-[var(--control-h)] shrink-0"
                >
                  Search
                </button>
              </div>
            </div>
            {/* Phones and tablets: one row that opens the filters in a bottom sheet, so the results stay where they
                are; from 1024px a disclosure, open while a filter or sort is in use (components/sheet.tsx). */}
            <SheetDisclosure
              title="Filter and sort"
              closeLabel="Close"
              open={active.length > 0 || filters.sort !== defaultSort(filters.q)}
              className="border-t border-rule"
              triggerClassName="flex min-h-11 items-center justify-between gap-2 font-medium"
              bodyClassName="space-y-[var(--space-stack)] pt-[var(--space-line)]"
              testId="bill-filters"
              trigger={
                <>
                <span>
                  Filter and sort
                  {active.length > 0 && (
                    <span className="ml-2 tabular-nums text-body font-normal">
                      ({active.length} active)
                    </span>
                  )}
                </span>
                <svg aria-hidden="true" viewBox="0 0 14 14" className="size-3.5 shrink-0 group-open:rotate-180 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path d="M3.5 5.5 7 9l3.5-3.5" />
                </svg>
                </>
              }
            >
            <HelpNote id="search.filters" />
                <fieldset className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <legend className="sr-only">Filters</legend>
                  <div>
                    <label
                      htmlFor="session"
                      className="filing-label mb-1 block"
                    >
                      <Term id="term.session">Session</Term>
                    </label>
                    <select
                      id="session"
                      name="session"
                      defaultValue={filters.session ?? ""}
                      className="control"
                    >
                      <option value="">All sessions</option>
                      {sessions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.bill_count})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="chamber"
                      className="filing-label mb-1 block"
                    >
                      Filed in
                    </label>
                    <select
                      id="chamber"
                      name="chamber"
                      defaultValue={filters.chamber ?? ""}
                      className="control"
                    >
                      <option value="">House or Senate</option>
                      <option value="house">House</option>
                      <option value="senate">Senate</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="status" className="filing-label mb-1 block">
                      Status
                    </label>
                    <select
                      id="status"
                      name="status"
                      defaultValue={filters.status ?? ""}
                      className="control"
                    >
                      <option value="">Any status</option>
                      {Object.entries(STATUS_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="topic" className="filing-label mb-1 block">
                      <Term id="term.subjects">Subject</Term>
                    </label>
                    <select
                      id="topic"
                      name="topic"
                      defaultValue={filters.topic ?? ""}
                      className="control"
                    >
                      <option value="">Any subject</option>
                      {topics.map((t) => (
                        <option key={t} value={t}>
                          {topicName(t)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="sort" className="filing-label mb-1 block">
                      Sort by
                    </label>
                    <select
                      id="sort"
                      name="sort"
                      defaultValue={filters.sort}
                      className="control"
                    >
                      <option value="filed">Filing date, newest first</option>
                      <option value="recent">Latest action</option>
                      <option value="number">Bill number</option>
                      {filters.q && !filters.billNumber && (
                        <option value="relevance">Best match</option>
                      )}
                    </select>
                  </div>
                </fieldset>
                <div className="flex flex-wrap items-center gap-3">
                  <button type="submit" className="button button-secondary">
                    Apply filters
                  </button>
                  {hasFilters && (
                    <Link
                      href="/bills"
                      className="link inline-flex min-h-11 items-center"
                    >
                      Clear all
                    </Link>
                  )}
                </div>
            </SheetDisclosure>
          </form>
        </div>
        <div className="col-span-full space-y-[var(--space-stack)] lg:col-span-4 lg:pl-[var(--rail-offset)] help-only">
          <HelpNote id="search.number-vs-keyword" />
          </div>
      </div>

      <ImpactDirectory
        scope={{
          session: filters.session,
          chamber: filters.chamber,
          status: filters.status,
          q: filters.q,
        }}
      >
      {ignored.length > 0 && (
        <SystemNotice
          tone="warning"
          title="Some of this search couldn’t be used"
        >
          <p>
            We skipped {ignored.join(", ")} because we didn&apos;t recognize the value. The results below use the
            rest of your search.
          </p>
        </SystemNotice>
      )}

      <div className="grid-page items-start gap-y-[var(--space-group)]">
        <section
          aria-labelledby="results-heading"
          className={
            preview && results.bills.length > 0
              ? "col-span-full space-y-[var(--space-stack)] lg:col-span-5"
              : "col-span-full space-y-[var(--space-stack)]"
          }
        >
          <h2
            id="results-heading"
            className="flex flex-wrap items-center gap-x-3 gap-y-2 text-heading font-medium"
            aria-live="polite"
          >
            {results.total === 0
              ? "No bills found"
              : `${results.total.toLocaleString("en-US")} bill${results.total === 1 ? "" : "s"}`}
            {filters.q && (
              <span className="font-normal"> for “{filters.q}”</span>
            )}
          </h2>

          {active.length > 0 && (
            <ul aria-label="Active filters" className="flex flex-wrap gap-1.5">
              {active.map((f) => (
                <li key={f.key}>
                  <Link
                    href={billsHref({ ...base, [f.key]: null })}
                    className="inline-flex min-h-11 items-center gap-2 border border-ink px-3 text-body font-medium no-underline hover:bg-surface"
                  >
                    {f.label}
                    <span aria-hidden="true" className="tabular-nums">
                      ×
                    </span>
                    <span className="sr-only">(remove filter)</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {results.total === 0 ? (
            <div className="space-y-3">
              <SystemNotice
                title={
                  hasFilters
                    ? "No bills match your search"
                    : "No bills to show yet"
                }
              >
                <ul className="ml-5 list-disc space-y-1">
                  {filters.billNumber && (
                    <li>
                      {filters.billNumber.billType} {filters.billNumber.number}{" "}
                      isn&apos;t on this site
                      {filters.session ? ` for session ${filters.session}` : ""}
                      . It may still exist on{" "}
                      <a href={OFFICIAL_SITE.url} className="link">
                        {OFFICIAL_SITE.name}
                      </a>
                      .
                    </li>
                  )}
                  {active.length > 0 && (
                    <li>
                      <Link href={billsHref({ q: filters.q })} className="link">
                        Search again without filters
                      </Link>
                    </li>
                  )}
                  {filters.q && !filters.billNumber && (
                    <li>Try fewer or different words.</li>
                  )}
                  <li>This site has {COVERAGE.short}.</li>
                </ul>
              </SystemNotice>
              <HelpNote id="search.empty" />
            </div>
          ) : results.bills.length === 0 ? (
            <SystemNotice
              title={`This search doesn’t have a page ${filters.page}`}
            >
              <p>
                The results end at page {totalPages}.{" "}
                <Link href={billsHref({ ...base, page: 1 })} className="link">
                  Go to the first page
                </Link>
              </p>
            </SystemNotice>
          ) : (
            <>
              <p className="caption-aside meta text-ink-muted">
                Showing {first}–{last} of{" "}
                {results.total.toLocaleString("en-US")} ·{" "}
                {SORT_DESCRIPTIONS[filters.sort]}
              </p>
              <PreviewLinks>
                <ol data-register className="bill-index border-t-2 border-ink">
                  {results.bills.map((bill) => (
                    <DirectoryEntry
                      key={bill.id}
                      bill={bill}
                      headline={headlines.get(`${bill.session_id}-${bill.identifier}`) ?? null}
                      selected={preview?.bill.id === bill.id}
                      previewHref={billsHref({
                        ...base,
                        page: filters.page,
                        preview: `${bill.session_id}-${billSlug(bill.bill_type, bill.bill_number)}`,
                      })}
                    />
                  ))}
                </ol>
              </PreviewLinks>
            </>
          )}

          {totalPages > 1 && (
            <nav
              aria-label="Pagination"
              className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pt-2 text-body"
            >
              <span>
                {filters.page > 1 && (
                  <Link
                    href={billsHref({ ...base, page: filters.page - 1 })}
                    className="button button-secondary"
                  >
                    ← Previous
                  </Link>
                )}
              </span>
              <span className="meta">
                Page {filters.page} of {totalPages}
              </span>
              <span className="text-right">
                {filters.page < totalPages && (
                  <Link
                    href={billsHref({ ...base, page: filters.page + 1 })}
                    className="button button-secondary"
                  >
                    Next →
                  </Link>
                )}
              </span>
            </nav>
          )}
        </section>

        {preview && results.bills.length > 0 && (
          <section
            aria-label="Record preview"
            tabIndex={0}
            className="hidden rounded-[var(--radius-lg)] focus-visible:outline-2 focus-visible:outline-offset-4 lg:sticky lg:top-[calc(var(--masthead-h)+var(--page-top))] lg:col-span-7 lg:block lg:max-h-[calc(100svh-var(--masthead-h)-3rem)] lg:overflow-y-auto"
          >
            <RecordPreview preview={preview} headline={headlines.get(`${preview.bill.session_id}-${preview.bill.identifier}`) ?? null} />
          </section>
        )}
      </div>
      </ImpactDirectory>
    </div>
  );
}
