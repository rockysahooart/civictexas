# Operating cost audit

Dec. 7, 2026. This audit was read-only. No infrastructure, plan, setting, credential or record was changed, nothing was purchased, and no paid call was made. It is the financial baseline for the Business Model Canvas and sustainability research.

How to read the figures:

- **Actual** means money already spent, with its record.
- **Projected** means an estimate from stated assumptions. Each one is labelled and can be changed in the model (section 10).
- Vendor prices were checked on the vendors' own pages on Dec. 7, 2026, with a source for each. Prices change, so recheck them before any budget decision.

## 1. Summary

| | |
| --- | --- |
| **Actual cash spent to date** | **$39.27**, all on Claude API summary generation (Dec. 4–5, 2026), against a $40 owner authorization. Every hosting, database, sync and CI service has cost $0. |
| **Current monthly run rate** | **$0**. Every service is on a free tier, and summary generation is off. |
| **Minimum compliant stack** | About **$46 a month (~$550 a year)**: Vercel Pro, Supabase Pro and a domain. |
| **Infrastructure by MAU** (base case, per month) | 100 and 1,000 MAU: $1–46 (free tiers plus a domain, up to the compliant stack). 10,000 MAU: about $66. 100,000 MAU: about $150, with a high case of about $600 (section 6). |
| **Summary generation** | Scales with the Legislature, not with users. A full regular session costs roughly **$850–$2,500** in API fees, depending on scope and batching. The current pipeline runs only at the top of that range (section 5). |
| **Human labor** | The largest cost by far. Reviewing summaries for one session is **$4k–$54k** of reviewer time, depending on scope. Fixed operations, verification, security and accessibility add **$12k–$23k a year** (section 7). |

Three findings matter most for the business model:

1. **The free tiers are not a durable base.**
   - Vercel's Hobby plan is limited to "personal or non-commercial use."
   - GitHub Pages may not host an online business.
   - Supabase Free has no backups and will run out of database space during the 90th Legislature.
   - So the real floor is about $46 a month, not $0, even with very few users.
2. **Costs scale with the Legislature more than with users.**
   - Database size, summary generation and review labor all follow the number of bills: about 11,500 measures were filed in each of the last two regular sessions.
   - Below about 10,000 MAU, hosting is the smallest line.
3. **Every page is rendered fresh for every request.** This includes crawlers. That one design choice drives hosting cost at scale (section 8, B1).

## 2. Inventory of services and dependencies

| Service | Used for | Plan | Cost now | Evidence |
| --- | --- | --- | --- | --- |
| Vercel | Web app (Next.js 16.5), region iad1, at civictexas-seven.vercel.app | Hobby | $0 | docs/deployment.md; response headers `server: Vercel`, `x-vercel-id …iad1…` |
| Supabase | PostgreSQL, East US. Two restricted logins: web through the transaction pooler, ingest through the session pooler | Free | $0 | docs/deployment.md; database size measured at 44 MB |
| GitHub Actions | CI; legislative sync every 3 hours; freshness watchdog twice an hour; Pages deploy | Free; the public repository runs on free standard runners | $0 | `.github/workflows/*`; `gh repo view` shows PUBLIC |
| GitHub Pages | Waitlist page | Free | $0 | `pages.yml` |
| GitHub Issues | Sync alerts (`sync-alert` label) | Free | $0 | `watchdog.yml` |
| Anthropic Claude API | Plain-language summaries (`claude-opus-5-5`); run by hand only, each run with an explicit budget | Pay as you go | **$39.27 actual** | docs/summarization.md; `validation.generation` on each summary |
| Texas Legislative Council FTP | Official bills, actions, versions and fiscal notes | Public; no published limits | $0 | docs/data-sources.md |
| House Journal (journals.house.texas.gov) | Record-vote counts and member votes | Public | $0 | `sync.yml` |
| Open States | Member party and district (public GitHub data, no key); API key only for manual vote review | Free key; not used on a schedule | $0 | `sync.yml`; docs/deployment.md |
| Domain | None; the app uses a `vercel.app` subdomain | — | $0 | — |
| Analytics, error tracking, uptime monitoring, email or form service | None installed. Waitlist signups are not connected to any form service. | — | $0 | `web/package.json` (dependencies: next, react, postgres); docs/deployment.md |

Not visible from the repository, and not included: tools used to build TexCivic (for example Claude, Figma or design subscriptions), any domain or email already bought elsewhere, and any legal, accounting or incorporation costs. Add these if they exist.

### Current usage (measured Dec. 7, 2026)

| Measure | Value |
| --- | --- |
| Database size | 44 MB of the 500 MB Free limit. The largest tables are `source_documents` (19 MB, 1,933 documents), `vote_records` (4.8 MB, 22,148 rows), `bills` (3.4 MB) and `ai_summaries` (1.9 MB). |
| Records | 1,870 bills: 90R has 1,855 prefiled (HB 1,276, SB 457, HJR 63, SJR 12, HCR 17, SCR 2, HR 28), and 89R has a 15-bill sample. |
| Published summaries | 205 approved. The public role sees only approved summaries, confirming the row-level security is still correct. |
| Page weight (compressed) | HTML: 11 KB (home), 19 KB (`/bills`), 29 KB (bill page), 32 KB (`/legislature`). Static assets on a bill page: 13 files, 453 KB. |
| Caching | Every route is `force-dynamic`, and HTML is sent as `no-store` (`x-vercel-cache: MISS`). Each view runs a server function and database queries. |
| Sync runs since Dec. 1 | 27: 24 succeeded, 2 failed, 1 was cancelled. Median run 0.4 minutes; the 90R full import took 88.5 minutes. |
| Watchdog runs actually started | 9 between Dec. 4 19:28 and Dec. 7 00:03 UTC (about 4 a day), against 48 a day scheduled. GitHub drops scheduled runs under load (section 9). |
| Connections | `max_connections` 60. Free pooler: 200 clients. |

## 3. Actual expenses

| Date | Item | Amount | Record |
| --- | --- | --- | --- |
| Dec. 4, 2026 | Summaries, first run (11 calls) | $1.1717 | docs/summarization.md |
| Dec. 4, 2026 | Summaries, second run (31 calls) and a 7-call retry | $5.2061 | same; running total $6.3778 |
| Dec. 5, 2026 | Population run (194 bills attempted, plus retries and a pilot) | $32.89 in this run | same; recorded total $39.27 |
| **Total** | | **$39.27** | Of $40 authorized; none remains |

These amounts are computed by the pipeline from token counts at list price. Check them against the Anthropic console invoice, which may add tax or round differently. Every other service has billed $0.

Unit cost, measured from the 205 approved summaries:

- Average tokens per call: 9,674 input and 5,417 output.
- Average cost per call: $0.147. The most expensive call was $0.495.
- All spending divided by approved summaries is **$0.19 per published summary**. This includes failed attempts, regenerations and summaries not published.

## 4. Free-tier limits and where TexCivic stands

| Service | Free limit (source) | TexCivic today | Breaks when |
| --- | --- | --- | --- |
| Vercel Hobby | Per month: 1M function invocations, 4 hours active CPU, 360 GB-hours memory, 100 GB transfer, 1M CDN requests. Personal or non-commercial use only. Over the limits, the team can be paused, usually for about 30 days. | Far below the limits | At about 10,000 MAU in the base case (CPU and CDN requests). Or **immediately**, once TexCivic is used commercially (donations, sponsorship, paid tiers or grants tied to a service could all count; "commercial" is not defined). |
| Supabase Free | 500 MB database, 5 GB egress, Nano compute, 200 pooler clients, no automatic backups, paused after 1 week of inactivity | 44 MB; egress not measurable without dashboard access | **Database space during the 90th session** (section 6.2), whatever the traffic. Egress at about 3,000 MAU in the base case. Backups: already a gap. |
| GitHub Actions | Unlimited standard runners for public repositories. Private repositories get $12 a month of compute (about 2,000 Linux minutes). | Public, so $0 | If the repository goes private: the watchdog and sync would use roughly 1,500–2,500 minutes a month, about the whole allowance. Beyond it, $0.006 per minute. |
| GitHub Pages | 1 GB site, 100 GB a month soft bandwidth limit; may not run an online business | Waitlist only | When the waitlist becomes part of a commercial offering. |
| Claude API | No free tier | Off; nothing runs on a schedule | Any new run needs a new owner-approved budget. |

Sources:

- Vercel: [Hobby plan](https://vercel.com/docs/plans/hobby) (updated Nov. 12, 2026), [Terms §4](https://vercel.com/legal/terms) (Oct. 19, 2026), [fair use](https://vercel.com/docs/limits/fair-use-guidelines).
- Supabase: [pricing](https://supabase.com/pricing), [compute and disk](https://supabase.com/docs/guides/platform/compute-and-disk) (Nov. 27, 2026).
- GitHub: [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

## 5. Legislative synchronization and summary generation

### Synchronization

Today, synchronization costs $0. It runs on free public-repository Actions minutes and reads free public sources, about 1 request per second.

Its cost does not grow with users. During a session it grows with the number of changed bills, which lengthens runs but stays free while the repository is public.

Its real costs are elsewhere:

- database growth (section 6.2);
- the labor of watching failures (section 7);
- the reliability risk of GitHub's scheduler (section 9).

### Summary generation

Volume for one regular session comes from the [Legislative Reference Library](https://lrl.texas.gov/sessions/billStatistics.cfm):

- 89R (2025): 9,014 bills and joint resolutions, out of 11,503 measures in all.
- 88R (2023): 8,345 bills and joint resolutions, out of 11,807 measures.

Simple and concurrent resolutions are skipped by the pipeline, which leaves about 9,000 summarizable measures per session.

The 90th Legislature convenes Jan. 12, 2027, unrestricted filing ends Mar. 12 and the session ends May 31. These dates are from the [Texas Tribune](https://www.texastribune.org/?p=252340) and are not yet on an official calendar.

| Scope (one regular session) | Summaries | Opus 5.5, as run today | Opus 5.5, Batch API (−50%) | Sonnet 5.5 (quality untested) | Sonnet 5.5, Batch API |
| --- | --- | --- | --- | --- | --- |
| A. Prioritized: bills that receive committee action | ~2,000 | $383 | $192 | $192 | $96 |
| B. Every bill and joint resolution, introduced version | ~8,800 (205 done) | $1,690 | $845 | $845 | $422 |
| C. B plus later substantive versions (committee substitute, engrossed, enrolled) | ~13,000 | $2,491 | $1,245 | $1,245 | $623 |

Assumptions:

- $0.19 per published summary on Opus 5.5 ($4 input / $20 output per million tokens), measured above. Sonnet 5.5 is $2 / $10. Batch pricing is 50% off.
- Scope A's 2,000 bills is an estimate; about a quarter of filed bills get a hearing.
- Scope C's extra 4,000 versions is an estimate.
- The pipeline today makes synchronous calls. The Batch API would need a code change, which is not implemented.
- Sonnet would need an evaluation run first (a paid run, needing approval). Its quality on TexCivic's checks is unknown.
- Special sessions are extra (the 89th had special sessions in 2025). Treat them as a few hundred bills each.

**Annualized:** regular sessions fall in odd years, so the cost is roughly half the per-session figure per year, plus special sessions. Summary cost does not change with MAU unless summaries were generated on demand, which is not planned. Recurring generation stays off.

Two risks attach to these figures:

- One very long bill, such as the General Appropriations Act, can cost several dollars a call. The budget guard prevents overspending.
- When a model is retired or prices change, every future run has to be priced again.

## 6. Projected costs at 100, 1,000, 10,000 and 100,000 MAU

### 6.1 Traffic assumptions

| Assumption | Low | Base | High | Basis |
| --- | --- | --- | --- | --- |
| Pageviews per MAU per month | 6 | 12 | 30 | Assumption: a few visits a month to look up bills |
| Bot renders on top of human pageviews | ×1.0 | ×1.5 | ×4.0 | Assumption. Public legislative pages attract search and AI crawlers, and every crawl is a full render. |
| Function invocations per render | 1.6 | 1.6 | 1.6 | Page, client navigation payloads and `/api/impact-index` |
| Active CPU per invocation | 0.12 s | 0.12 s | 0.12 s | Assumption, using measured server response times of 0.25–0.5 s |
| CDN requests per render | 6 | 6 | 6 | HTML, payloads, and a share of the 13 static assets not in the browser cache |
| Transfer | 25 KB HTML per render, plus 450 KB of assets 1.5 times per user per month | | | Measured page weights |
| Database egress per invocation | 60 KB | 60 KB | 60 KB | Assumption; bill-text pages return the most |

### 6.2 Database growth (independent of MAU)

The database holds 44 MB today, with 1,855 prefiled bills, almost all with a single version. A full regular session brings:

- about 11,500 measures;
- several versions and fiscal notes for each bill that moves;
- 10–20 actions per bill;
- 1,500–2,500 House record votes, at about 28 KB of member votes each (measured: 4.8 MB for 170 votes);
- the summaries.

Estimated size at the end of the 90th session: **0.6–1.0 GB**. That is over Supabase Free's 500 MB, most likely between the March 12 filing deadline and the end of the session in May. **Supabase Pro ($25 a month, 8 GB) is needed by spring 2027 regardless of traffic.** Loading the full 89R session as well would roughly double the size. Even so, it stays well inside 8 GB for several sessions (8 GB, then $0.125 per GB).

### 6.3 Monthly infrastructure cost

Prices used:

- Vercel Pro (iad1):
  - $20 a month, including $20 of usage credit.
  - Function invocations $0.60 per million; active CPU $0.128 per hour; memory $0.0106 per GB-hour.
  - Flat-rate CDN: 1M requests and 1 TB included, then $20 (10M), $100 (50M) or $300 (150M) a month.
- Supabase Pro: $25, including $10 of compute credit, 8 GB disk and 250 GB egress (then $0.09 per GB).
- Domain: about $11 a year (.org renewal at cost, via a third-party price tracker; unverified with the registrar).

| MAU (base case) | Human pageviews / renders a month | Vercel | Supabase | Domain | **Infrastructure per month** | **Per year** |
| --- | --- | --- | --- | --- | --- | --- |
| 100 | 1,200 / 1,800 | $0 Hobby, or $20 Pro if commercial | $0 now; $25 from spring 2027 | $1 | **$1–46** | $12–552 |
| 1,000 | 12k / 18k | $0, or $20 | $0 now; $25 from spring 2027 | $1 | **$1–46** | $12–552 |
| 10,000 | 120k / 180k | $40 (Hobby exceeded; 1.08M CDN requests means the $20 tier) | $25 (17 GB egress is over Free) | $1 | **$66** | ~$790 |
| 100,000 | 1.2M / 1.8M | $120 (10.8M CDN requests means the $100 tier; function usage about $20, covered by the credit) | $25–35 (173 GB egress is inside 250 GB; a compute step may be needed) | $1 | **~$150** | ~$1,800 |

Ranges by traffic case, per month:

| MAU | Low | Base | High |
| --- | --- | --- | --- |
| 100 | $1–46 | $1–46 | $1–46 |
| 1,000 | $1–46 | $1–46 | $46. CPU passes the Hobby limit, so Pro is needed. |
| 10,000 | $46 | $66 | $66–$116. Medium compute may be needed for connections. |
| 100,000 | $66 | ~$150 | **~$600**: Vercel ~$433 (72M CDN requests at the $300 tier, plus ~$113 of function usage); Supabase ~$156 ($25, $81 of egress, ~$50 net for Medium compute) |

Optional services, priced but not required today:

| Service | Price |
| --- | --- |
| Error tracking: Sentry Developer | Free (5k errors) |
| Error tracking: Sentry Team | $26 a month, billed annually |
| Uptime monitoring: UptimeRobot Free | 50 monitors, 5-minute checks, commercial use allowed |
| Waitlist email: Buttondown | Free for 100 subscribers; paid tiers above that were not priced |
| Waitlist email: Formspree | Free for 50 submissions a month; $10–15 a month for 200 |
| Point-in-time recovery | About $100 a month for 7 days (not covered by Supabase's spend cap) |

Sources:

- Vercel: [Pro plan](https://vercel.com/docs/plans/pro-plan), [iad1 pricing](https://vercel.com/docs/pricing/regional-pricing/iad1), [flat-rate CDN](https://vercel.com/docs/pricing/flat-rate-cdn).
- Supabase: [pricing](https://supabase.com/pricing), [PITR](https://supabase.com/docs/guides/platform/manage-your-usage/point-in-time-recovery).
- Others: [Sentry](https://sentry.io/pricing/), [UptimeRobot](https://uptimerobot.com/pricing/), [Buttondown](https://buttondown.com/pricing), [Formspree](https://formspree.io/plans), [domain prices](https://cfdomainpricing.com/) (third-party).

## 7. Human labor

No labor is paid today. The figures below are shadow costs: what the work would cost if paid. They let the Business Model Canvas compare volunteer, staff and contractor options.

Rates are planning assumptions, not quotes:

- reviewer or research assistant: $25 an hour;
- developer: $75 an hour;
- accessibility work: done by the developer, plus an external audit.

Replace them with real offers.

### Tied to the Legislature (per regular session, independent of MAU)

| Work | Assumption | Hours | Shadow cost |
| --- | --- | --- | --- |
| Summary review before publication, scope A | 5–10 minutes each (assumption; measure the real time) | 167–333 | $4.2k–8.3k |
| Summary review, scope B | as above | 733–1,467 | $18k–37k |
| Summary review, scope C | as above | 1,083–2,167 | $27k–54k |

Reviewing 9,000 bills in a 140-day session means about 65 bills a day. The current practice of bulk approval after automated checks is faster, but it shifts accuracy risk onto the validators. It is documented on the Transparency page.

### Fixed operations (per year)

| Work | Assumption | Hours a year | Shadow cost |
| --- | --- | --- | --- |
| Legislative verification | Weekly 20-record check against TLC files in session (about 2 hours a week × 20 weeks); 1 hour a month otherwise | ~50 | ~$1,250 |
| Data reliability and sync operations | Triage of watchdog alerts, FTP failures and upstream format changes: 6–10 hours a month in session, 2–4 otherwise | 60–100 | $4.5k–7.5k |
| Security and maintenance | Dependency and framework upgrades, advisories, credential rotation, permission re-checks: 4–8 hours a month | 48–96 | $3.6k–7.2k |
| Accessibility maintenance | Checks on each release, about 2 hours a month (automated axe tests already run free) | ~24 | ~$1.8k |
| External accessibility audit | Annual manual WCAG 2.2 AA audit, including assistive-technology testing (currently untested) | — | $1.25k–5k (indicative vendor prices: [Accessible.org](https://accessible.org/pricing/), [Frontkit](https://thefrontkit.com/blogs/accessibility-audit-cost-2026)) |
| **Total fixed** | | | **~$12k–23k a year** |

### Scaling with MAU (support, error reports, later moderation of comments and accounts)

The assumption is 0.5% of MAU contacting support or filing a report each month, at about 5 minutes each, plus about an hour a month of fixed upkeep.

| MAU | Hours a month | Shadow cost a year |
| --- | --- | --- |
| 100 | ~1 | ~$300 |
| 1,000 | ~1.5 | ~$450 |
| 10,000 | ~5 | ~$1.5k |
| 100,000 | ~43 | ~$12.9k |

### Combined annual view (base traffic, scope B summaries, session year)

| MAU | Infrastructure | Summaries (API) | Summary review | Fixed labor | MAU labor | **Total cash, if everything is paid** |
| --- | --- | --- | --- | --- | --- | --- |
| 100 | $552 | $845–1,690 | $18k–37k | $12k–23k | $0.3k | **~$32k–62k** |
| 1,000 | $552 | same | same | same | $0.45k | **~$32k–62k** |
| 10,000 | ~$790 | same | same | same | $1.5k | **~$34k–64k** |
| 100,000 | ~$1.8k | same | same | same | $12.9k | **~$46k–76k** |

In a non-session year, summary costs and review labor fall to near zero, apart from special sessions. With volunteer review and founder-run operations, cash costs fall to about $550–1,800 a year for infrastructure plus the summary API bill.

## 8. Scaling bottlenecks

| # | Bottleneck | Trigger | Effect | Options (not implemented) |
| --- | --- | --- | --- | --- |
| B1 | Every page is `force-dynamic` with `no-store` | Traffic, and above all crawlers | Each view costs a function call, CPU and database egress. Crawlers can multiply the bill (×4 in the high case). | Cache legislative pages and revalidate after each sync (ISR reads are $0.40 per million on Vercel); block abusive AI crawlers in `robots.txt` |
| B2 | Supabase Free database space | 90th session, spring 2027 | Writes fail once the limit is reached | Move to Pro ($25) before the filing deadline |
| B3 | Database egress | About 3,000 MAU (base) on Free; about 145,000 MAU on Pro | Free stops serving; Pro bills overage | B1 caching; keep bill text out of list queries |
| B4 | Pooler connections (200 on Free and Micro) | Traffic spikes, such as a viral bill or a news link | Connection errors and the "data unavailable" state | Larger compute ($15–60); caching |
| B5 | Summary review capacity | About 65 bills a day in session | Backlog; pressure to bulk-approve | Narrow the scope (A); prioritize by hearings; add reviewers |
| B6 | GitHub scheduler | Busy periods | Missed syncs. Today about 4 of 48 watchdog runs a day actually start. | An external trigger (documented as an option in `docs/operations.md`) |

## 9. Unexpected cost and continuity risks

1. **Plan terms, not usage, force upgrades.**
   - Vercel Hobby is for non-commercial use only, and GitHub Pages may not host an online business.
   - Donations, sponsorships, paid features or service contracts could make TexCivic commercial. The terms do not define the word.
   - Budget for Vercel Pro ($20 a month) from the first revenue.
2. **On Hobby, a traffic spike causes an outage, not a bill.** Vercel can pause a Hobby team that goes over its limits, typically for about 30 days, and it does not resume on its own.
3. **No database backups on Supabase Free.** Losing the database means rebuilding from the TLC files, by full import, at about 1.5 hours per session. Approved summaries and review notes cannot be rebuilt without paying again. Pro has 7 days of daily backups; point-in-time recovery is about $100 a month more.
4. **Scheduled workflows stop after 60 days without repository activity.** Between sessions, sync and watchdog would both stop silently.
5. **Making the repository private would start Actions billing.** At current schedules the watchdog and sync use about the whole $12 monthly allowance.
6. **Spend caps have gaps.**
   - Vercel Pro starts with a $200 on-demand budget and does not pause projects by default.
   - Supabase's spend cap does not cover compute, point-in-time recovery or other add-ons.
   - Set alerts before upgrading.
7. **Summary costs can be repeated.**
   - A new bill version needs a new summary.
   - A prompt or validator change can call for regeneration.
   - A model can be retired.
   - Very long bills are expensive.
   - The budget guard limits each run, not the session total, which is the owner's decision.
8. **Free upstream sources are not guaranteed.** TLC publishes no limits and warns that it blocks scraping. Open States can change without notice.
9. **The waitlist collects nothing yet.** Connecting it will add a service, and a privacy obligation, once it passes the free tier.
10. **Not estimated here:** legal review, nonprofit or business registration, insurance, accounting, a custom email domain, and paid assistive-technology testing beyond the audit range.

## 10. Reproducing the projections

The model is a short Python script. Its inputs are the constants at the top: traffic, page weight, token counts and prices. It prints usage for each MAU level and traffic case, and summary costs by scope. It is [operating-cost-model.py](operating-cost-model.py), next to this report. To update the projections, measure real traffic from Vercel and Supabase usage dashboards once available, and replace the assumptions in section 6.1.

What would make these figures firmer:

- Vercel usage over a month (invocations, CPU, CDN requests, bot share);
- Supabase egress and database growth through January–March 2027;
- the real time spent reviewing a summary;
- the Anthropic invoice for Dec. 2026.
