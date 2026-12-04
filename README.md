# TexCivic

**Texas legislation, made accessible.**

TexCivic is an independent, nonpartisan civic information platform designed and developed by [Rocky Sahoo](https://rockysahoo.space) to make Texas legislation easier to understand, follow and engage with. Built on official legislative records, TexCivic aims to make government more accessible, transparent and approachable for everyone.

**Status: Early public version.** The legislative directory is live at **https://civictexas-seven.vercel.app**. It holds bills filed for the 90th Legislature (2027) and a small sample from the 89th, copied from the official Texas Legislative Council files every 6 hours. AI summaries use Claude (Anthropic) for a small, reviewed set of recently filed bills.

**Public waitlist:** https://rockysahooart.github.io/civictexas/

> TexCivic is not affiliated with the State of Texas, the Texas Legislature, any government agency or any political party.

## Contents

1. [Mission](#mission)
2. [Planned features](#planned-features)
3. [Technology stack](#technology-stack)
4. [Legislative data sources](#legislative-data-sources)
5. [System architecture](#system-architecture)
6. [Accuracy and transparency](#accuracy-and-transparency)
7. [Repository structure](#repository-structure)
8. [Development roadmap](#development-roadmap)
9. [Getting started](#getting-started)
10. [Credits](#credits)
11. [Contributing](#contributing)
12. [Privacy and independence](#privacy-and-independence)
13. [License](#license)

## Mission

TexCivic exists to narrow the distance between Texans and their state government. The project is guided by five commitments:

- **Legislative transparency.** Make it easy to see what has been filed, what has changed and where a bill stands, with links back to the official record.
- **Civic education.** Explain how the legislative process works and what a bill would do, without assuming prior knowledge.
- **Accessibility.** Write in plain language and build to recognized accessibility standards so the information is usable by as many people as possible.
- **Informed participation.** Give people the context they need to form their own views and take part in public conversations.
- **Political neutrality.** Present legislation without endorsing or opposing it, and without attributing motives to its authors.

## Planned features

| Feature | Current state |
| --- | --- |
| Near-real-time Texas legislative updates | **Live**: sync every 6 hours from the official files, which refresh about daily. Not real-time. |
| Searchable bill directory | **Live** for the 90th Legislature, plus a sample from the 89th |
| Plain-language, source-grounded bill summaries | Claude adapter, validation, budget guard and review built; first run limited to page 1 of the directory. |
| Original legislative documents | **Live**: full text of every stored version, plus official HTML/PDF links |
| Legislative status and voting history | **Live**: status, full action history, committee vote tallies and record vote references. Member party and district from Open States. House record votes show counts and each member's vote from the official House Journal. Senate member votes are not included yet. |
| Bill amendments and version comparisons | Every version is stored, with added and deleted text marked. A side-by-side comparison is planned. |
| Legislative impact explanations | Planned, as part of summaries |
| Personalized bill tracking and notifications | Database tables only |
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
| Automation | GitHub Actions | **Live**: CI, and a sync every 6 hours |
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

Everything except the AI model works locally today. Details are in [docs/architecture.md](docs/architecture.md).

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

- **Source-grounded AI summarization.** Summaries will be generated from the text of a specific official bill version, not from a title or description alone. AI-generated summaries can contain errors. They will be clearly labeled and will never be presented as guaranteed to be accurate.
- **Direct citations.** Summary statements will point to the bill sections they are based on, and those citations will be checked against the source text.
- **Bill version tracking.** Enforced: every version is stored, changed text is saved as a new snapshot instead of overwriting the old one (a database trigger blocks edits), and summaries of outdated text are automatically withdrawn.
- **Data freshness.** Enforced: each bill shows when it was last synchronized and when the source last changed it, and records past the freshness threshold are flagged. The application does not claim real-time updates.
- **Political neutrality.** Summaries will not recommend supporting or opposing legislation and will not infer political motives.
- **Human review and error reporting.** Summaries are public only after a person approves them (enforced by row-level security). Anyone can report an error on a bill or summary without an account.
- **Proposed versus enacted law.** Statuses come from the official action history using published rules, and each status carries a plain explanation that never calls proposed legislation law. Summary validation rejects "now law" wording for bills that aren't enacted.
- **Facts, interpretations and opinions.** Official legislative facts, AI-generated explanations and community opinions will be visually and structurally separated.

## Repository structure

```
.
├── index.html, styles.css, script.js, assets/   # Public waitlist (GitHub Pages, unchanged)
├── web/                          # Application (Next.js)
│   └── src/
│       ├── app/                  # Routes: /, /bills, /bills/[session]/[billId], /about, /transparency
│       ├── components/           # Design-system components (admin/), Help Mode (help/), bill text, notices
│       └── lib/                  # Database access, queries, search parsing, status labels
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
├── docs/                         # Architecture, data sources, deployment, summarization, roadmap
├── .github/workflows/            # CI, scheduled sync, and the Pages deploy (waitlist files only)
├── .env.example                  # Every environment variable, without real values
└── pytest.ini
```

The waitlist and the application are independent. The waitlist is static files at the root. GitHub Pages publishes only those four files (`index.html`, `styles.css`, `script.js`, `assets/`) through `.github/workflows/pages.yml`, so application code, docs and tests are not served. The application lives in `web/` and will be hosted separately on Vercel. Neither depends on the other.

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
- [x] Automated bill synchronization (every 6 hours on GitHub Actions; reconnects after dropped connections and resumes interrupted runs)

### Phase 3: Legislative explorer

- [x] Search and filtering
- [x] Bill detail pages
- [x] Legislative status tracking
- [x] Original document viewing
- [x] Help Mode: definitions, reading guides and status guidance from official sources ([docs/help-mode.md](docs/help-mode.md))
- [x] Administrative Modernism design system ([docs/design-system.md](docs/design-system.md))
- [x] Legislative figures: chamber seats, roll-call votes and party breakdowns ([docs/design-system.md](docs/design-system.md#legislative-figures))

### Phase 4: AI-powered comprehension

- [ ] Plain-language summarization (no model connected)
- [ ] Source citations (citation checking built and tested; no real summaries yet)
- [ ] Accuracy evaluation (harness and starter dataset built; no model evaluated yet)
- [ ] Bill version comparisons

### Phase 5: Personalization

- [ ] User accounts
- [ ] Saved bills
- [ ] Legislative notifications

### Phase 6: Community engagement

- [ ] Bill-specific discussions
- [ ] Community feedback
- [ ] Content moderation
- [x] Reporting mechanisms (anonymous error reports on bills and summaries; no moderation queue yet)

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

The app runs on Vercel from `main`, with its database on Supabase and the sync on GitHub Actions, all on free tiers. [docs/deployment.md](docs/deployment.md) covers setup, credentials, rotation and troubleshooting.

## Credits

[Rocky Sahoo](https://rockysahoo.space). Product design, user experience, visual identity and development of TexCivic.

Type: Inter, IBM Plex Mono and Courier Prime, self-hosted under the SIL Open Font License (`web/src/fonts`).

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
