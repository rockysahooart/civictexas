# Development roadmap

In priority order. An item is checked only when it has been implemented and verified.

## Milestone 1: Go live (done 2026-12-03, except where noted)

- [x] Supabase project with migrations and restricted roles ([deployment.md](deployment.md))
- [x] Production sync on GitHub Actions, with reconnection and resume
- [x] App deployed on Vercel at https://civictexas-seven.vercel.app and checked in a production QA pass
- [x] Full 90R import complete (1,820 bills, 2026-12-03)
- [ ] Connect the waitlist to a form service
- [ ] Choose a license
- [x] Rate-limit anonymous error reports (database-enforced)

## Milestone 2: Complete official data (Phase 3 starting point)

- [x] Next.js 16 upgrade (clears the PostCSS advisory; `npm audit` reports 0 vulnerabilities)

- [ ] Store bill analyses (linked now, not stored)
- [x] House member-level floor votes from the official House Journal (counts and every member's vote for each TLC record vote; all 148 record votes in the 89R sample checked)
- [ ] Senate member-level floor votes from the Senate Journal. TLC gives Senate record votes no number, so matching a journal vote to a bill needs its own design.
- [x] Open States vote import hardened and kept off (its Texas member lists failed the journal check)
- [x] Add legislator party and district from Open States, per Legislature, labeled as non-authoritative
- [ ] Add special sessions automatically
- [ ] Version comparison view (diff between two versions)
- [ ] Monitoring: alert when a sync fails or data passes the stale threshold

## Comprehension: meaning, status, personal impact

The product's priorities ([product-requirements.md](product-requirements.md)). Dependencies are listed there in order.

- [x] Bill pages organized around "What does it mean?", "What's the status?", "How could it affect you?" and "How can you get involved?", with the record in expandable panels
- [x] Honest empty states where no reviewed explanation exists
- [ ] Model provider approved (owner decision, paid)
- [ ] Explanation schema: affected-population classes, conditions, applicability dates, per-claim evidence
- [ ] Statutory context for amended code sections
- [ ] Reviewed explanations published for a first set of bills
- [ ] Comprehension testing with residents
- [ ] Voluntary circumstances profile and transparent relevance matching

## Phase 3 design: Administrative Modernism 2.0

- [x] Figma type system (Inter, IBM Plex Mono, Courier Prime; self-hosted), fluid type tokens, dramatic scale contrast ([design-system.md](design-system.md))
- [x] Editorial page headers, ruled sections, no eyebrows, codes, figure numbers or accent-bar callouts
- [x] Wider page frame (1536px) on a 4/8/12-column grid; reading text held to 42rem
- [x] Homepage headline and copy: "You shouldn't need a law degree to understand Texas laws."

## Phase 3 design: Administrative Modernism and Help Mode

- [x] Design tokens, type and reusable components ([design-system.md](design-system.md))
- [x] Homepage oriented to recent filings, latest actions and bills that became law
- [x] Bill pages reordered: identity, status, latest action, caption, people, votes, history, documents, sources (superseded by the three-question layout)
- [x] Help Mode with a reviewed, cited registry ([help-mode.md](help-mode.md))
- [x] Clear loading, empty, error, outage, offline and report states ([system-states.md](system-states.md))
- [x] Playwright and axe tests across seven widths, Help Mode on and off
- [x] Legislative figures: seat diagrams, roll-call charts, party breakdowns, thresholds and chamber composition
- [ ] Senate member votes (Senate Journal)
- [ ] Committee membership and committee member votes
- [ ] District maps from verified boundaries
- [ ] Run the Playwright suite in CI (needs a database service in the workflow)
- [ ] Return HTTP 404 for missing bill pages

## Milestone 3: Summaries

- [ ] Choose and approve a model provider, and add its adapter
- [ ] Expand the evaluation set to at least 20 real bill versions, with reviewer-written required facts
- [ ] Review interface for staff (now a CLI)
- [ ] Publish the first reviewed summaries

## Milestone 4: Accounts and tracking

- [ ] Supabase Auth (`@supabase/ssr`) with profiles
- [ ] Saved bills
- [ ] Email notifications when saved bills change

## Milestone 5: Community

- [ ] Bill-specific discussion with moderation, ordered by time
- [ ] Moderation queue for `content_reports`, and appeals
- [ ] Community guidelines

## Done in the Phase 2 proof of concept

- [x] Repository audit. Waitlist preserved, application in its own directories.
- [x] Data source research ([data-sources.md](data-sources.md))
- [x] Database schema with RLS (20 tables), applied and tested on PostgreSQL 16
- [x] Ingestion from official TLC bulk files: sample, incremental and full modes, verified against 89R and 90R
- [x] Status mapping with tests based on real records
- [x] Searchable directory and bill detail pages with loading, empty, error, stale and not-found states
- [x] Summarization architecture, validation, review workflow and evaluation set (no provider connected)
- [x] Anonymous error reporting
- [x] CI workflow, passing on clean GitHub runners
- [x] Scheduled sync workflow (inactive until configured)
- [x] GitHub Pages publishes only the waitlist files
- [x] Supabase default grants revoked, with a test that mimics them
