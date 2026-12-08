# TexCivic

**Texas legislation that's relevant to you.**

TexCivic helps Texans stay informed about legislation relevant to their lives, work and communities, without having to search for it. Tell it a little about your life and work, and the front page becomes your own edition: the bills relevant to you, what could change, who could be affected and what it would mean for you, with the official record a click away.

TexCivic is an independent, nonpartisan project designed and developed by [Rocky Sahoo](https://rockysahoo.space). Everything it says about a bill comes from the official legislative record.

**Status: early public version**, live at **https://texascivic.org**.

- 1,855 bills filed for the 90th Legislature (2027), and a sample of 15 from the 89th, checked against the official Texas Legislative Council files every three hours.
- 583 of those bills have a plain-language summary written with Claude (Anthropic) from the official bill text. Each one cites the bill and was approved by a person before publication. Only bills with a summary can be matched to your choices so far.

**Public waitlist:** https://rockysahooart.github.io/civictexas/

> TexCivic is not affiliated with the State of Texas, the Texas Legislature, any government agency or any political party.

## Contents

1. [What TexCivic is for](#what-texcivic-is-for)
2. [Supporting tools](#supporting-tools)
3. [How it differs from other sources](#how-it-differs-from-other-sources)
4. [Future opportunities](#future-opportunities)
5. [Mission](#mission)
6. [Feature status](#feature-status)
7. [Technology stack](#technology-stack)
8. [Legislative data sources](#legislative-data-sources)
9. [System architecture](#system-architecture)
10. [Accuracy and transparency](#accuracy-and-transparency)
11. [Repository structure](#repository-structure)
12. [Development roadmap](#development-roadmap)
13. [Getting started](#getting-started)
14. [Credits](#credits)
15. [Contributing](#contributing)
16. [Privacy and independence](#privacy-and-independence)
17. [License](#license)

## What TexCivic is for

Most people never look up a bill. They hear about a law after it passes, if at all. TexCivic is built for that reader, around five priorities.

1. **Personalized discovery.** Find legislation relevant to your everyday life and work. For you opens with a short sidebar of choices in four areas, Home & family, Health & wellbeing, Money & everyday life and Work & business, each a handful of broad options (renting, raising children, Medicaid, utility bills, taxes, running a business, health care work and more), with specific jobs and regions as optional refinements. Before you choose, the reading area beside it shows what's happening in Texas; as you tick, the bills relevant to you appear there at once, like turning the pages of a publication rather than filling in a form.
2. **Professional intelligence.** Follow legislative developments in your field. Work & business covers working and job seeking, running a business and 11 industries, from health care and education to farming, construction, finance and the licensed trades, with individual jobs under each.
3. **Continuous awareness.** See what's new since your last visit, what's moving, and which enacted laws take effect soon. The Calendar lists sessions, deadlines, committee hearings and effective dates, each marked as on the record, set by law, expected, or only if a bill passes. Each bill says where it stands now and what has to happen next.
4. **Accessible information.** Explanations are written in plain language and backed by official evidence: each statement quotes the section of the bill it comes from. Help Mode explains legislative terms and steps where they appear.
5. **Privacy-first personalization.** You don't need an account, and you're never asked for personal details. Your choices stay in your browser: they are not sent to the server or put in the address, a cookie or analytics. You can turn off remembering them, or clear them at any time.

Choices are matched only to what a reviewed summary says, and each match shows its evidence. When there are few matches, the page says relevant legislation is still being analyzed. It never says that nothing affects you, and it keeps showing legislation of broad public interest.

## Supporting tools

The personal edition sits on top of a complete public record, available to anyone:

- **Bill directory and search.** Every bill in the current session, searchable by number, subject or text, with filters for status, chamber and topic.
- **Bill pages.** Each bill's summary, status, full action history, every official version with changes marked, committee and floor votes, and links to the official record.
- **The Legislature.** Who holds each House and Senate seat, by party and district. Bill pages show how each House member voted on record votes.
- **Awaiting Impact Analysis.** Bills that don't have a summary yet, listed so that missing coverage is visible rather than hidden.
- **Sources and Transparency.** Where the data comes from, when it was last checked, how summaries are written and approved, and how to report an error.

## How it differs from other sources

**Legislative databases**, including the Legislature's own website, are the authoritative record, and TexCivic links to them throughout. They are organized around bills: you need to know what to look for. TexCivic starts from the reader and works back to the bills, and explains them in plain language.

**General-purpose AI chat tools** can explain a bill on request, but their answers vary with the question, may not say which text they relied on, and aren't reviewed. TexCivic's summaries are written ahead of time from one specific official version of a bill, quote the sections they rely on, pass automated checks, and are approved by a person before anyone sees them. When the official text changes, the old summary is withdrawn. Everyone reading a bill sees the same explanation.

TexCivic covers less than either: only Texas state legislation, and only the bills that have been summarized so far.

## Future opportunities

These are not built. They are directions the project could take.

- **Geographic personalization.** Today you can say you live in a rural area, the border region or on the Gulf Coast. Going further would mean legislation that names your county or city, and your own representatives found from your address.
- **Local government.** City councils, county commissioners courts and school boards, whose decisions often matter as much as state law but are harder to follow.
- **Optional accounts and notifications.** Saved bills and alerts when a bill you follow moves, for people who want them. Personalization would continue to work without an account.

## Mission

TexCivic exists to narrow the distance between Texans and their state government. The project is guided by five commitments:

- **Legislative transparency.** Make it easy to see what has been filed, what has changed and where a bill stands, with links back to the official record.
- **Civic education.** Explain how the legislative process works and what a bill would do, without assuming prior knowledge.
- **Accessibility.** Write in plain language and build to recognized accessibility standards so the information is usable by as many people as possible.
- **Informed participation.** Give people the context they need to form their own views and take part in public conversations.
- **Political neutrality.** Present legislation without endorsing or opposing it, and without attributing motives to its authors.

## Feature status

| Feature | Current state |
| --- | --- |
| Personalized front page | **Live**: a sidebar of broad choices in four areas beside the bills they find, updated as you choose, with each bill's relevance explained from its cited summary. Choices never leave the browser. |
| Legislative calendar | **Live**: sessions, deadlines counted by law, committee hearings from bill histories, effective dates of enacted laws, and the dates proposals would take effect if passed, by list or by month, optionally narrowed to your choices. Committee notices published ahead of meetings are not synced yet. |
| Near-real-time Texas legislative updates | **Live**: checked against the official files every three hours, with a watchdog every 30 minutes that catches up missed checks. The official files refresh about daily. Not real-time. |
| Searchable bill directory | **Live** for the 90th Legislature, plus a sample from the 89th |
| Plain-language, source-grounded bill summaries | **Live** for 583 bills. Each is generated from one official bill version, checked automatically and approved by a person. Bills without one are listed under Awaiting Impact Analysis. |
| Original legislative documents | **Live**: full text of every stored version, plus official HTML/PDF links |
| Legislative status and voting history | **Live**: status, full action history, committee vote tallies and record vote references. Member party and district from Open States. House record votes show counts and each member's vote from the official House Journal. Senate member votes are not included yet. |
| Bill amendments and version comparisons | Every version is stored, with added and deleted text marked. A side-by-side comparison is planned. |
| Legislative impact explanations | **Live**: who could be affected and how, from each summary's cited statements, matched to the For you choices |
| Saved bills and notifications | Database tables only |
| Community feedback and discussions | Database tables only |
| Transparent sourcing and AI accuracy reporting | **Live**: sources and sync times on every bill, plus anonymous error reports |

## Technology stack

| Area | Technology | Status |
| --- | --- | --- |
| Waitlist page | HTML, CSS, JavaScript (no framework) | **Implemented** |
| Waitlist hosting | GitHub Pages | **Implemented** |
| Waitlist signups | External form service (for example, Formspree) | Integration point built; no service connected yet |
| Frontend | Next.js 16, React 19, TypeScript | **Live** |
| Styling | Tailwind CSS 4 with the project's own design system | **Implemented** |
| Database | Supabase PostgreSQL (production), PostgreSQL 16 (local) | **Live** |
| Authentication | Supabase Auth | Proposed (schema and RLS ready) |
| Data ingestion | Python (standard library plus `psycopg`) | **Implemented** |
| Legislative data | Texas Legislative Council bulk files (official) | **Implemented**. Open States supplies member party and district. LegiScan is not used. |
| AI summarization | Claude (Anthropic API), provider-agnostic interface | **Implemented.** Runs only when started by a maintainer, within an approved budget. |
| Search | PostgreSQL full-text search | **Implemented** |
| Automation | GitHub Actions | **Live**: CI; a sync every three hours; a watchdog every 30 minutes, kept running by a self-restarting heartbeat rather than GitHub's unreliable cron ([docs/operations.md](docs/operations.md)) |
| Application hosting | Vercel (Hobby) | **Live** |

Deviations from the proposed stack, and the reasons for them, are documented in [docs/architecture.md](docs/architecture.md#deviations-from-the-proposed-stack).

## Legislative data sources

| Source | What it is |
| --- | --- |
| [Texas Legislature Online](https://capitol.texas.gov/) | The Legislature's official website for bills, actions, committees and members. |
| [Texas Legislative Council bulk downloads](https://capitol.texas.gov/billlookup/filedownloads.aspx) | Official bulk files: bill history, bill text, fiscal notes and analyses, organized by legislative session. |
| [Open States API](https://docs.openstates.org/api-v3/) | A third-party API with structured state legislative data. Requires a free API key. |
| [LegiScan](https://legiscan.com/) | A third-party legislative tracking service with an API. Requires registration. |
| [LegiScan Texas datasets](https://legiscan.com/TX/datasets) | Downloadable LegiScan datasets for Texas sessions. |

**Official Texas legislative records are the authoritative source of truth.** Open States and LegiScan are useful for structured data and supplementary infrastructure, but they repackage official records. They are not independent legislative authorities. Where a third-party record disagrees with the official record, the official record wins.

The application currently uses only the official Texas Legislative Council bulk files. It does not scrape websites, it spaces its requests at least one second apart, and it shows the source and disclaimer on every bill. Third-party sources would plug into the same provider interface. A detailed comparison of all five sources is in [docs/data-sources.md](docs/data-sources.md).

## System architecture

Everything except the AI model runs locally. Details are in [docs/architecture.md](docs/architecture.md).

```mermaid
flowchart LR
    subgraph Sources["Official legislative sources"]
        TLO["Texas Legislature Online /<br/>Legislative Council bulk files"]
    end
    TP["Third-party APIs<br/>(Open States, LegiScan)"]

    Ingest["Data ingestion<br/>(Python)"]
    Validate["Validation and<br/>normalization"]
    DB[("Database<br/>(PostgreSQL)")]
    AI["AI summarization<br/>(grounded in a specific bill version)"]
    App["TexCivic application"]
    Community["Community feedback<br/>(stored separately)"]

    TLO --> Ingest
    TP -.supplementary.-> Ingest
    Ingest --> Validate --> DB
    DB -- official bill text --> AI
    AI -- reviewed summaries, AI-assisted attribution --> DB
    DB -- legislative records and summaries --> App
    Community <--> App
```

Community feedback is kept apart from legislative records and generated summaries. It is stored in separate tables, shown in separate parts of the interface, and never used as an input to bill data or summaries.

## Accuracy and transparency

These are the standards the project holds itself to. Where a standard is already enforced in code, the item says so.

- **Source-grounded AI summarization.** Enforced: summaries are generated from the text of one specific official bill version, never from a title or description alone. AI-generated summaries can contain errors. They are labeled and never presented as guaranteed to be accurate.
- **Direct citations.** Enforced: every summary statement quotes the bill section it is based on, and quotes and sections are checked against the source text before a summary can be approved.
- **Bill version tracking.** Enforced: every version is stored, changed text is saved as a new snapshot instead of overwriting the old one (a database trigger blocks edits), and summaries of outdated text are automatically withdrawn.
- **Data freshness.** Enforced: each bill shows when it was last synchronized and when the source last changed it, and records past the freshness threshold are flagged. The application does not claim real-time updates.
- **Political neutrality.** Enforced in validation: summaries never recommend supporting or opposing legislation and never infer motives. Interface copy describes relevance, not threat or benefit, unless the bill's text supports it.
- **Human review and error reporting.** Summaries are public only after a person approves them (enforced by row-level security). Some were approved in bulk after passing the automated checks rather than read line by line; Sources & Transparency says which. Anyone can report an error on a bill or summary without an account.
- **Coverage is never presented as relevance.** When the personal edition has few results, it says legislation relevant to you is still being analyzed, never that nothing affects you.
- **Proposed versus enacted law.** Statuses come from the official action history using published rules, and each status carries a plain explanation that never calls proposed legislation law. Summary validation rejects "now law" wording for bills that aren't enacted.
- **Facts, interpretations and opinions.** Official legislative facts and AI-generated explanations are visually and structurally separated; community opinions will be too.

## Repository structure

```
.
├── index.html, styles.css, script.js, assets/   # Public waitlist (GitHub Pages, unchanged)
├── web/                          # Application (Next.js)
│   └── src/
│       ├── app/                  # Routes: / (personal edition), /bills, /bills/[session]/[billId], /legislature,
│       │                         #   /awaiting-impact-analysis, /about, /transparency
│       ├── components/           # Personal edition and preferences (edition/), design system, Help Mode (help/), notices
│       └── lib/                  # Database access, queries, impact taxonomy and matching (impact/), freshness
├── ingestion/                    # Legislative data ingestion (Python)
│   ├── civictexas_ingest/        # Providers, parsing, status mapping, sync
│   ├── sample_bills.json         # The proof-of-concept bill sample
│   └── tests/                    # Unit, database and RLS tests; official record fixtures
├── summarization/                # AI summarization (Python)
│   ├── civictexas_summarize/     # Schema, prompt, provider interface, validation, review
│   ├── evals/cases.json          # Evaluation dataset
│   └── tests/
├── supabase/
│   ├── migrations/               # Database schema, indexes, triggers, RLS
│   └── local/                    # Local-only Supabase stand-in for plain PostgreSQL
├── scripts/dev-db.sh             # Start, reset and stop the local database
├── docs/                         # Architecture, data sources, deployment, operations, summarization, audits
├── .github/workflows/            # CI; sync, watchdog and heartbeat; the Pages deploy (waitlist files only)
├── .env.example                  # Every environment variable, without real values
└── pytest.ini
```

The waitlist and the application are independent. The waitlist is static files at the root. GitHub Pages publishes only those four files (`index.html`, `styles.css`, `script.js`, `assets/`) through `.github/workflows/pages.yml`, so application code, docs and tests are not served. The application lives in `web/` and is hosted separately on Vercel. Neither depends on the other.

## Development roadmap

Items are checked only when their implementation has been verified.

### Phase 1: Project foundation

- [x] Repository initialization
- [x] README documentation
- [x] GitHub Pages deployment
- [ ] Public waitlist (page is live; signup collection is not connected to a form service yet)

### Phase 2: Legislative data infrastructure

- [x] Data source research ([docs/data-sources.md](docs/data-sources.md))
- [x] Official data integration (Texas Legislative Council bulk files). Open States supplies member party and district. House member-level floor votes come from the official House Journal.
- [x] Database architecture (migrations, RLS, tested on PostgreSQL 16)
- [x] Automated bill synchronization (every three hours on GitHub Actions; reconnects after dropped connections, resumes interrupted runs, never runs twice at once)
- [x] Freshness watchdog with catch-up syncs and alerts, kept running every 30 minutes by a heartbeat that doesn't depend on cron

### Phase 3: Legislative explorer

- [x] Search and filtering
- [x] Bill detail pages
- [x] Legislative status tracking
- [x] Original document viewing
- [x] Help Mode: definitions, reading guides and status guidance from official sources ([docs/help-mode.md](docs/help-mode.md))
- [x] Editorial design system: one sans and one serif, wide layouts up to ultrawide ([docs/design-system.md](docs/design-system.md))
- [x] Legislature page: who holds each seat, by party and district
- [x] Legislative figures: chamber seats, roll-call votes and party breakdowns ([docs/design-system.md](docs/design-system.md#legislative-figures))

### Phase 4: AI-powered comprehension

- [x] Plain-language summarization (583 bills; Claude; generated only when a maintainer starts a run, within an approved budget)
- [x] Source citations (every statement quotes the bill; quotes and sections are checked automatically)
- [x] Impact classification by population and industry ([docs/impact-filters.md](docs/impact-filters.md))
- [ ] Accuracy evaluation at scale (harness and a three-case dataset; automated checks don't prove a summary is a fair reading)
- [ ] Bill version comparisons

### Phase 5: Personalization

- [x] Personal edition: choices from four areas reshape the front page, stored only in the browser
- [x] Personalization first: a sidebar of six to eight broad choices per area beside the bills, with jobs and regions as refinements
- [x] Legislative calendar, optionally narrowed to your choices
- [x] Neutral relevance copy: "Bills relevant to you" and "What this means for you", never implying a bill doesn't apply because it hasn't been analyzed yet
- [ ] Geographic personalization by county, city and district (future opportunity)
- [ ] Optional user accounts
- [ ] Saved bills
- [ ] Legislative notifications

### Phase 6: Community engagement

- [ ] Bill-specific discussions
- [ ] Community feedback
- [ ] Content moderation
- [x] Reporting mechanisms (anonymous error reports on bills and summaries; no moderation queue yet)

### Future: Local government

- [ ] City councils, county commissioners courts and school boards (not started; see [Future opportunities](#future-opportunities))

## Getting started

### Clone the repository

```bash
git clone https://github.com/rockysahooart/civictexas.git
cd civictexas
```

### The waitlist

The waitlist has no dependencies. Serve the repository root and open http://localhost:8000:

```bash
python3 -m http.server 8000
```

Signups need a form service. Paste its endpoint into `WAITLIST_ENDPOINT` at the top of [`script.js`](script.js). Until then, the form says signups aren't open and never pretends a signup worked. Subscriber emails are held by the form service and never stored in this repository.

### The application

You need Node.js 22, Python 3.9 or newer, and PostgreSQL 16. On macOS with Homebrew:

```bash
brew install node@22 postgresql@16
```

`node@22` is not added to your PATH automatically. Add it for the current shell:

```bash
export PATH="$(brew --prefix node@22)/bin:$PATH"
```

**1. Configure environment variables.** Every variable is listed in [`.env.example`](.env.example), and the defaults work for local development. The ingestion commands read variables from your shell. The web app reads `web/.env.local`:

```bash
printf 'DATABASE_URL=postgresql://postgres@localhost:54329/civictexas\n' > web/.env.local
```

**2. Start a local database and apply the migrations.** It runs on port 54329, with data in `.local/` (git-ignored).

```bash
scripts/dev-db.sh start
```

```bash
scripts/dev-db.sh reset
```

**3. Load real bills from the official source.** This takes about three minutes because requests are spaced out.

```bash
python3 -m venv ingestion/.venv && ingestion/.venv/bin/pip install -r ingestion/requirements-dev.txt
```

```bash
cd ingestion && export DATABASE_URL=postgresql://postgres@localhost:54329/civictexas && .venv/bin/python -m civictexas_ingest sync --session 89R --mode sample && .venv/bin/python -m civictexas_ingest sync --session 90R --mode sample
```

Other modes: `--mode incremental` (only bills changed since the last run) and `--mode full --limit 50`.

**4. Run the web app** at http://localhost:3000:

```bash
cd web && npm install && npm run dev
```

### Tests

```bash
TEST_DATABASE_ADMIN_URL=postgresql://postgres@localhost:54329/postgres ingestion/.venv/bin/python -m pytest
```

```bash
cd summarization && ../ingestion/.venv/bin/python -m civictexas_summarize.evaluate
```

```bash
cd web && npm run lint && npm run typecheck && npm test && npm run build
```

Browser tests (Playwright and axe) run against a built app using your installed Chrome. See [docs/design-system.md](docs/design-system.md#testing) and [docs/system-states.md](docs/system-states.md).

```bash
cd web && npx playwright test
```

The database tests create and drop throwaway databases (`civictexas_test`, `civictexas_sumtest`). They are skipped when `TEST_DATABASE_ADMIN_URL` is not set.

### GitHub Pages deployment

The waitlist is published at https://rockysahooart.github.io/civictexas/ by the **Deploy waitlist to GitHub Pages** workflow. It runs when a push to `main` changes a waitlist file, and can also be started by hand from the Actions tab. **Settings → Pages → Source** is set to **GitHub Actions**.

### Production

The app runs on Vercel from `main`, with its database on Supabase and the sync on GitHub Actions, all on free tiers. Summary generation is the only paid service, and it runs only when a maintainer starts it. [docs/deployment.md](docs/deployment.md) covers setup, credentials, rotation and troubleshooting. [docs/operations.md](docs/operations.md) covers the sync schedule, the watchdog and heartbeat, and what to do when data looks old. [docs/network-access.md](docs/network-access.md) records VPN, filtered-DNS and domain-reputation testing, and how to request a vendor recategorization.

## Credits

[Rocky Sahoo](https://rockysahoo.space). Product design, user experience, visual identity and development of TexCivic.

Type: Inter and Source Serif 4, self-hosted under the SIL Open Font License (`web/src/fonts`).

## Contributing

Contributions are welcome. Because this project deals with public information about government, a few standards matter more than usual.

- **Reporting bugs.** Open a [GitHub issue](https://github.com/rockysahooart/civictexas/issues) describing what happened, what you expected, and how to reproduce it. Include your browser and device for display problems.
- **Proposing features.** Open an issue that explains the problem the feature solves and who it helps. Check the [roadmap](#development-roadmap) first.
- **Submitting pull requests.** Fork the repository, create a branch, keep changes focused, and describe what you changed and how you tested it. Link the related issue.
- **Maintaining political neutrality.** Do not add content, wording or design that favors or opposes a party, candidate, legislator or position.
- **Protecting user privacy.** Never commit personal information, subscriber emails, API keys or other credentials. Collect only the data a feature needs.
- **Ensuring legislative accuracy.** Cite official sources for legislative information. Never invent bill data. Clearly label any test fixtures or sample data as such.
- **Following accessibility standards.** Aim for [WCAG 2.2](https://www.w3.org/TR/WCAG22/) level AA: semantic HTML, keyboard support, visible focus and sufficient color contrast.

## Privacy and independence

- TexCivic is an independent civic technology initiative.
- TexCivic is not affiliated with the Texas state government, the Texas Legislature or any political party.
- Legislative summaries are for general information only and do not constitute legal advice.
- Community contributions represent the opinions of the individuals who post them, not TexCivic.
- Personal information and API credentials must never be committed to this repository.

## License

**No license has been selected yet.** This is a pending decision. Until a license is added, the default copyright rules apply: the code is publicly visible, but others do not have permission to reuse, modify or distribute it. A license will be chosen and added to this section and to a `LICENSE` file once it is decided.
